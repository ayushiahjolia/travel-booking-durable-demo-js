/**
 * Simulates notification delivery (email, loyalty system).
 *
 * Used in the parallel post-booking step to show concurrent span branches.
 */

export function sendConfirmationEmail(
  email: string,
  bookingId: string,
  segmentCount: number
): boolean {
  console.log(
    `Sending booking confirmation to ${email} for booking ${bookingId} (${segmentCount} segments)`
  );
  return true;
}

export function creditLoyaltyPoints(
  loyaltyTier: string,
  travelerName: string,
  totalSpent: number
): boolean {
  const points = calculatePoints(loyaltyTier, totalSpent);
  console.log(
    `Crediting ${points} loyalty points to ${travelerName} (tier: ${loyaltyTier}, spent: ${totalSpent})`
  );
  return true;
}

function calculatePoints(tier: string, spent: number): number {
  const multiplier =
    tier === "gold" ? 3 : tier === "silver" ? 2 : 1;
  return Math.floor(spent * multiplier);
}
