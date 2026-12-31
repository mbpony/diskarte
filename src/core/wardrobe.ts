// Wardrobe: which items can be worn, on which body slot, and their overlay tint.
// Purely a catalog — ownership checks live in Simulation, rendering in BarangayScene.
export type WearSlot = 'torso' | 'feet' | 'bag' | 'wrist' | 'neck' | 'ears' | 'hand';

export interface WearableDef {
  slot: WearSlot;
  tint: number;
}

export const WEARABLES: Record<string, WearableDef> = {
  item_hoodie: { slot: 'torso', tint: 0x8b6cf0 }, // Cozy Hoodie — mall purple
  item_ukay_hoodie: { slot: 'torso', tint: 0x5fa8a0 }, // Ukay Hoodie — faded teal
  item_sneakers: { slot: 'feet', tint: 0xf4f4f4 }, // Fresh Sneakers — crisp white
  item_ukay_sneakers: { slot: 'feet', tint: 0xc9b98a }, // Ukay Sneakers — dusty beige
  item_leather_bag: { slot: 'bag', tint: 0x8a5a33 },
  item_wristwatch: { slot: 'wrist', tint: 0xdfe6ee },
  item_necklace: { slot: 'neck', tint: 0xf2c14e },
  item_earrings: { slot: 'ears', tint: 0xf9a8d4 },
  item_umbrella: { slot: 'hand', tint: 0xe05a4e }, // Payong — classic red
};

export const SLOT_LABELS: Record<WearSlot, string> = {
  torso: 'Top',
  feet: 'Footwear',
  bag: 'Bag',
  wrist: 'Wrist',
  neck: 'Neck',
  ears: 'Ears',
  hand: 'Hand',
};

export const SNEAKERS = ['item_sneakers', 'item_ukay_sneakers'];
