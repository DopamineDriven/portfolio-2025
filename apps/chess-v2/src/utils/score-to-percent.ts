/** Translate the white fill by 50% at equality, saturating at ±10 pawns. */
export function scoreToPercent(score: number) {
  return 50 - Math.max(-10, Math.min(10, score)) * 5;
}
