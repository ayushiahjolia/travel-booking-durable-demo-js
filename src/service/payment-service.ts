import { PaymentResult, PaymentStatus } from "../model/types";
import { randomUUID } from "crypto";

/**
 * Simulates a payment gateway (e.g., Stripe, Adyen).
 *
 * Intentionally fails on the first attempt to exercise the retry mechanism
 * in the durable step, producing multiple attempt spans visible in X-Ray.
 */
let attemptCounter = 0;

export function processPayment(
  cardToken: string,
  amount: number,
  currency: string
): PaymentResult {
  attemptCounter++;

  // Simulate a transient failure on the first attempt
  if (attemptCounter === 1) {
    throw new PaymentTransientError("Gateway timeout — please retry");
  }

  const transactionId = `TXN-${randomUUID().substring(0, 12).toUpperCase()}`;

  return {
    transactionId,
    status: PaymentStatus.AUTHORIZED,
    amountCharged: amount,
    currency,
    processedAt: new Date().toISOString(),
  };
}

/** Reset the attempt counter (useful for testing). */
export function resetPaymentAttempts(): void {
  attemptCounter = 0;
}

export class PaymentTransientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentTransientError";
  }
}
