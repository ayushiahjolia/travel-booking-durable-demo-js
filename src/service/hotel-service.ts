import { HotelBooking, TravelPreferences, TripSegment } from "../model/types";
import { randomUUID } from "crypto";

/**
 * Simulates a hotel booking API (e.g., Booking.com, Expedia partner API).
 */
export function bookHotel(
  segment: TripSegment,
  preferences: TravelPreferences
): HotelBooking {
  const confirmationCode = `HT-${randomUUID().substring(0, 8).toUpperCase()}`;
  const hotel = pickHotel(segment.destination, preferences.hotelCategory);
  const roomType = resolveRoomType(preferences.hotelCategory);
  const nights = daysBetween(segment.departureDate, segment.returnDate!);
  const nightlyRate = resolveNightlyRate(preferences.hotelCategory);
  const totalPrice = Math.round(nightlyRate * nights * 100) / 100;

  return {
    confirmationCode,
    hotelName: hotel,
    city: segment.destination,
    roomType,
    checkIn: segment.departureDate,
    checkOut: segment.returnDate!,
    nightlyRate,
    nights,
    totalPrice,
    bookedAt: new Date().toISOString(),
  };
}

function pickHotel(city: string, category: string): string {
  if (category === "luxury") return `The Ritz-Carlton ${city}`;
  if (category === "business") return `Marriott ${city} Downtown`;
  return `Holiday Inn Express ${city}`;
}

function resolveRoomType(category: string): string {
  if (category === "luxury") return "Executive Suite";
  if (category === "business") return "King Business Room";
  return "Standard Double";
}

function resolveNightlyRate(category: string): number {
  if (category === "luxury") return Math.round((350 + Math.random() * 200) * 100) / 100;
  if (category === "business") return Math.round((150 + Math.random() * 100) * 100) / 100;
  return Math.round((80 + Math.random() * 60) * 100) / 100;
}

function daysBetween(start: string, end: string): number {
  const msPerDay = 86400000;
  return Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / msPerDay
  );
}
