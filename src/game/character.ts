// Which chibi body represents the player. Pure — unit-tested without Phaser.
export type PlayerGender = 'f' | 'm' | null;

export function characterTextureFor(gender: PlayerGender): string {
  if (gender === 'f') return 'character_f';
  if (gender === 'm') return 'character_m';
  return 'character'; // the original San Isidro boy (legacy saves, random NPC days)
}
