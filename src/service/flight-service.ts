import { FlightBooking, TravelPreferences, TripSegment } from "../model/types";
import { randomUUID } from "crypto";

/**
 * Simulates a flight booking API (e.g., Amadeus, Sabre).
 */
export function bookFlight(
  segment: TripSegment,
  preferences: TravelPreferences
): FlightBooking {
  const confirmationCode = `FL-${randomUUID().substring(0, 8).toUpperCase()}`;
  const airline = pickAirline(segment.origin, segment.destination);
  const flightNumber = `${airline.substring(0, 2).toUpperCase()}${1000 + Math.floor(Math.random() * 8999)}`;
  const price = Math.round((250 + Math.random() * 750) * 100) / 100;
  const seat = resolveSeat(preferences.seatPreference);

  return {
    confirmationCode,
    airline,
    flightNumber,
    origin: segment.origin,
    destination: segment.destination,
    departureTime: `${segment.departureDate}T08:30:00Z`,
    arrivalTime: `${segment.departureDate}T14:45:00Z`,
    seat,
    price,
    bookedAt: new Date().toISOString(),
  };
}

function pickAirline(origin: string, destination: string): string {
  const airlines = [
    "United Airlines",
    "Delta Air Lines",
    "British Airways",
    "Lufthansa",
    "Emirates",
  ];
  const hash = Math.abs(hashCode(origin + destination));
  return airlines[hash % airlines.length];
}

function resolveSeat(preference: string): string {
  const row = 1 + Math.floor(Math.random() * 30);
  if (preference === "window") return `${row}A`;
  if (preference === "aisle") return `${row}C`;
  return `${row}B`;
}

function hashCode(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (Math.imul(31, hash) + s.charCodeAt(i)) | 0;
  }
  return hash;
}
