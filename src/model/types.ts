/**
 * Travel Booking Request — input to the durable workflow.
 */
export interface TravelBookingRequest {
  bookingId: string;
  traveler: Traveler;
  segments: TripSegment[];
  payment: PaymentInfo;
  preferences: TravelPreferences;
}

export interface Traveler {
  name: string;
  email: string;
  loyaltyTier: string;
}

export interface TripSegment {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string | null;
  needsHotel: boolean;
  needsCar: boolean;
}

export interface PaymentInfo {
  cardToken: string;
  currency: string;
}

export interface TravelPreferences {
  seatPreference: string;
  hotelCategory: string;
  carCategory: string;
  travelInsurance: boolean;
}

/**
 * Travel Booking Result — output of the durable workflow.
 */
export interface TravelBookingResult {
  bookingId: string;
  status: BookingStatus;
  segments: SegmentBookingResult[];
  payment: PaymentResult;
  notifications: NotificationResult;
  completedAt: string;
}

export enum BookingStatus {
  CONFIRMED = "CONFIRMED",
  PARTIALLY_CONFIRMED = "PARTIALLY_CONFIRMED",
  FAILED = "FAILED",
}

export interface SegmentBookingResult {
  segmentLabel: string;
  flight: FlightBooking;
  hotel: HotelBooking | null;
  car: CarRental | null;
}

export interface FlightBooking {
  confirmationCode: string;
  airline: string;
  flightNumber: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  seat: string;
  price: number;
  bookedAt: string;
}

export interface HotelBooking {
  confirmationCode: string;
  hotelName: string;
  city: string;
  roomType: string;
  checkIn: string;
  checkOut: string;
  nightlyRate: number;
  nights: number;
  totalPrice: number;
  bookedAt: string;
}

export interface CarRental {
  confirmationCode: string;
  provider: string;
  carClass: string;
  pickupLocation: string;
  pickupDate: string;
  returnDate: string;
  dailyRate: number;
  days: number;
  totalPrice: number;
  bookedAt: string;
}

export interface PaymentResult {
  transactionId: string;
  status: PaymentStatus;
  amountCharged: number;
  currency: string;
  processedAt: string;
}

export enum PaymentStatus {
  AUTHORIZED = "AUTHORIZED",
  DECLINED = "DECLINED",
  FAILED = "FAILED",
}

export interface NotificationResult {
  emailSent: boolean;
  pointsCredited: boolean;
}
