export const tiers = ['', 'Common', 'Uncommon', 'Rare', 'Legendary', 'One in a Pelican'];
export const scores = [0, 10, 30, 60, 85, 100];

// Completed rounds may still carry scores from the original scale.
export function rarity(result) {
  if (result.tier != null) return result.tier;
  const level = scores.indexOf(result.points);
  return level < 0 ? ({20:1,40:2,80:4}[result.points] ?? 0) : level;
}
