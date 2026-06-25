import { CarRental, TravelPreferences, TripSegment } from "../model/types";
import { randomUUID } from "crypto";

/**
 * Simulates a car rental booking API (e.g., Hertz, Enterprise).
 */
export function bookCar(
  segment: TripSegment,
  preferences: TravelPreferences
): CarRental {
  const confirmationCode = `CR-${randomUUID().substring(0, 8).toUpperCase()}`;
  const provider = pickProvider(segment.destination);
  const carClass = resolveCarClass(preferences.carCategory);
  const days = daysBetween(segment.departureDate, segment.returnDate!);
  const dailyRate = resolveDailyRate(preferences.carCategory);
  const totalPrice = Math.round(dailyRate * days * 100) / 100;

  return {
    confirmationCode,
    provider,
    carClass,
    pickupLocation: `${segment.destination} Airport`,
    pickupDate: segment.departureDate,
    returnDate: segment.returnDate!,
    dailyRate,
    days,
    totalPrice,
    bookedAt: new Date().toISOString(),
  };
}

function pickProvider(city: string): string {
  const providers = ["Hertz", "Enterprise", "Avis", "National", "Budget"];
  const hash = Math.abs(hashCode(city));
  return providers[hash % providers.length];
}

function resolveCarClass(category: string): string {
  if (category === "luxury") return "Premium SUV";
  if (category === "full-size") return "Full-Size Sedan";
  return "Compact";
}

function resolveDailyRate(category: string): number {
  if (category === "luxury") return Math.round((120 + Math.random() * 80) * 100) / 100;
  if (category === "full-size") return Math.round((60 + Math.random() * 40) * 100) / 100;
  return Math.round((30 + Math.random() * 25) * 100) / 100;
}

function daysBetween(start: string, end: string): number {
  const msPerDay = 86400000;
  return Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / msPerDay
  );
}

function hashCode(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (Math.imul(31, hash) + s.charCodeAt(i)) | 0;
  }
  return hash;
}
