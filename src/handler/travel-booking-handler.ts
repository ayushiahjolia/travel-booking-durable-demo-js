import {
  withDurableExecution,
  DurableContext,
} from "@aws/durable-execution-sdk-js";
import { DurableExecutionOtelPlugin } from "@aws/durable-execution-sdk-js-otel";
import {
  TravelBookingRequest,
  TravelBookingResult,
  BookingStatus,
  SegmentBookingResult,
  TripSegment,
  TravelPreferences,
  PaymentResult,
} from "../model/types";
import { processPayment } from "../service/payment-service";
import { bookFlight } from "../service/flight-service";
import { bookHotel } from "../service/hotel-service";
import { bookCar } from "../service/car-rental-service";
import {
  sendConfirmationEmail,
  creditLoyaltyPoints,
} from "../service/notification-service";

/**
 * Travel Booking Workflow — AWS Lambda Durable Functions + OTel Demo (TypeScript).
 *
 * This handler demonstrates a realistic multi-step travel booking workflow that
 * exercises every major durable operation type, producing a rich distributed
 * trace in AWS X-Ray:
 *
 * Workflow Steps:
 * 1. Validate Request (step) — validates input and calculates total cost
 * 2. Process Payment (step + retry) — charges the card; intentionally fails once
 * 3. Payment Settlement (wait) — suspends execution; forces new invocation
 * 4. Book Segments (map) — processes each trip segment concurrently
 * 5. Post-Booking (parallel) — send confirmation + credit loyalty points
 * 6. Return final result
 */
const handler = async (
  event: TravelBookingRequest,
  context: DurableContext
): Promise<TravelBookingResult> => {
  context.logger.info("Starting travel booking workflow", {
    bookingId: event.bookingId,
  });

  // ─── Step 1: Validate Request ──────────────────────────────────────────
  const totalEstimate = await context.step(
    "validate-request",
    async (stepCtx) => {
      stepCtx.logger.info("Validating booking request", {
        traveler: event.traveler.name,
      });
      validateRequest(event);
      return estimateTotalCost(event.segments);
    }
  );

  context.logger.info("Request validated", {
    totalEstimate,
    currency: event.payment.currency,
  });

  // ─── Step 2: Process Payment (with retry) ──────────────────────────────
  // Payment gateway is flaky — configured to retry with exponential backoff.
  // First attempt intentionally fails to demonstrate retry spans in X-Ray.
  const paymentResult = await context.step(
    "process-payment",
    async () => {
      return processPayment(
        event.payment.cardToken,
        totalEstimate,
        event.payment.currency
      );
    },
    {
      retryStrategy: (error: Error, attempt: number) => ({
        shouldRetry: attempt < 3,
        delay: { seconds: Math.pow(2, attempt) },
      }),
    }
  );

  context.logger.info("Payment authorized", {
    transactionId: paymentResult.transactionId,
  });

  // ─── Step 3: Wait for Payment Settlement ───────────────────────────────
  // This wait suspends the Lambda invocation. When execution resumes,
  // the OTel plugin stitches both invocations into a single trace.
  await context.wait("payment-settlement", { seconds: 10 });

  context.logger.info("Payment settled. Proceeding to book segments.");

  // ─── Step 4: Book All Trip Segments (map — concurrent) ─────────────────
  // Each segment (e.g., "JFK → LHR") is processed concurrently.
  // Inside each segment, a child context creates a nested span hierarchy.
  const segmentResults = await context.map(
    "book-segments",
    event.segments,
    async (childCtx, segment, index) => {
      return await bookSegment(childCtx, segment, event.preferences);
    },
    {
      itemNamer: (segment: TripSegment, index: number) =>
        `${segment.origin}-${segment.destination}`,
    }
  );

  const bookedSegments: SegmentBookingResult[] = segmentResults.getResults();

  context.logger.info("Segments booked", {
    booked: bookedSegments.length,
    total: event.segments.length,
  });

  // ─── Step 5: Post-Booking Notifications (parallel — fan-out) ───────────
  // Send confirmation email and credit loyalty points simultaneously.
  const notificationResults = await context.parallel(
    "post-booking",
    [
      {
        name: "send-confirmation",
        func: async (branchCtx) => {
          return await branchCtx.step("send-email", async () => {
            return sendConfirmationEmail(
              event.traveler.email,
              event.bookingId,
              bookedSegments.length
            );
          });
        },
      },
      {
        name: "credit-loyalty",
        func: async (branchCtx) => {
          return await branchCtx.step("credit-points", async () => {
            return creditLoyaltyPoints(
              event.traveler.loyaltyTier,
              event.traveler.name,
              paymentResult.amountCharged
            );
          });
        },
      },
    ]
  );

  const emailSent = notificationResults.successCount > 0;
  const pointsCredited = notificationResults.successCount === 2;

  context.logger.info("Notifications complete", { emailSent, pointsCredited });

  // ─── Return final result ───────────────────────────────────────────────
  const status =
    bookedSegments.length === event.segments.length
      ? BookingStatus.CONFIRMED
      : BookingStatus.PARTIALLY_CONFIRMED;

  return {
    bookingId: event.bookingId,
    status,
    segments: bookedSegments,
    payment: paymentResult,
    notifications: { emailSent, pointsCredited },
    completedAt: new Date().toISOString(),
  };
};

/**
 * Books all services for a single trip segment inside a child context.
 * Creates a nested span hierarchy: segment → book-flight → book-hotel → book-car
 */
async function bookSegment(
  childCtx: DurableContext,
  segment: TripSegment,
  preferences: TravelPreferences
): Promise<SegmentBookingResult> {
  const segmentLabel = `${segment.origin} → ${segment.destination}`;

  // Always book a flight
  const flight = await childCtx.step("book-flight", async () => {
    return bookFlight(segment, preferences);
  });

  // Book hotel if needed
  let hotel = null;
  if (segment.needsHotel) {
    hotel = await childCtx.step("book-hotel", async () => {
      return bookHotel(segment, preferences);
    });
  }

  // Book car if needed
  let car = null;
  if (segment.needsCar) {
    car = await childCtx.step("book-car", async () => {
      return bookCar(segment, preferences);
    });
  }

  return { segmentLabel, flight, hotel, car };
}

function validateRequest(request: TravelBookingRequest): void {
  if (!request.segments || request.segments.length === 0) {
    throw new Error("At least one trip segment is required");
  }
  if (!request.traveler || !request.traveler.email) {
    throw new Error("Traveler information with email is required");
  }
  if (!request.payment || !request.payment.cardToken) {
    throw new Error("Payment information is required");
  }
}

function estimateTotalCost(segments: TripSegment[]): number {
  let total = 0;
  for (const segment of segments) {
    total += 500; // flight
    if (segment.needsHotel && segment.returnDate) {
      const nights = daysBetween(segment.departureDate, segment.returnDate);
      total += 200 * nights;
    }
    if (segment.needsCar && segment.returnDate) {
      const days = daysBetween(segment.departureDate, segment.returnDate);
      total += 50 * days;
    }
  }
  return total;
}

function daysBetween(start: string, end: string): number {
  const msPerDay = 86400000;
  return Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / msPerDay
  );
}

// ─── Export the durable handler with OTel plugin ─────────────────────────────
export const lambdaHandler = withDurableExecution(handler, {
  plugins: [new DurableExecutionOtelPlugin()],
});
