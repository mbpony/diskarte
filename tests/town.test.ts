import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { gossipLine, type GossipContext } from '../src/core/social/gossip';
import { toCentavos } from '../src/types/money';

const ctx = (over: Partial<GossipContext>): GossipContext => ({
  npcId: 'npc_aling_rosa',
  raining: false,
  umbrellaOn: false,
  luxuryWorn: [],
  loanDueInDays: null,
  hunger: 80,
  mood: 70,
  ...over,
});

describe('tsismis — NPCs notice the world', () => {
  it('rain without an umbrella turns every conversation to the payong', () => {
    const g = gossipLine(ctx({ raining: true }));
    expect(g?.tag).toBe('rain');
    expect(g?.line).toMatch(/payong|bente|lugaw|bangka|Payong/i);
    // with the payong on, nobody nags about rain
    expect(gossipLine(ctx({ raining: true, umbrellaOn: true }))).toBeNull();
  });

  it('an installment due within 3 days earns a reminder — later dues do not', () => {
    const g = gossipLine(ctx({ npcId: 'npc_mang_domeng', loanDueInDays: 2 }));
    expect(g?.tag).toBe('loan');
    expect(g?.line).toContain('installment');
    expect(gossipLine(ctx({ loanDueInDays: 6 }))).toBeNull();
    expect(gossipLine(ctx({ loanDueInDays: 0 }))).not.toBeNull(); // due today!
  });

  it('wearing jewelry earns compliments — Rosa gossips to her kumares', () => {
    const g = gossipLine(ctx({ luxuryWorn: ['item_necklace'] }));
    expect(g?.tag).toBe('luxury');
    expect(g?.line).toMatch(/alahas|Galleria|yaman/);
  });

  it('hunger below 30 draws food advice — Kuya Ben leads with lugaw', () => {
    const g = gossipLine(ctx({ npcId: 'npc_kuya_ben', hunger: 25 }));
    expect(g?.tag).toBe('hungry');
    expect(g?.line).toContain('lugaw');
    expect(gossipLine(ctx({ npcId: 'npc_kuya_ben', hunger: 60 }))).toBeNull();
  });

  it('low mood gets the chapel nudge from Dr. Cruz', () => {
    const g = gossipLine(ctx({ npcId: 'npc_dr_cruz', mood: 20 }));
    expect(g?.tag).toBe('mood');
    expect(g?.line).toContain('kapilya');
  });
});

describe('npcLine + small talk — the sim side', () => {
  it('gossip overrides stock dialogue during a bagyo — until you wear the payong', () => {
    const { sim } = makeGame();
    sim.debugTriggerEvent('evt_bagyo');
    expect(sim.npcLine('npc_aling_rosa')).toMatch(/payong|₱120/);
    sim.buyItem('item_umbrella', 'poi_sari_sari');
    sim.equipItem('item_umbrella');
    const dry = sim.npcLine('npc_aling_rosa');
    expect(dry).not.toMatch(/payong/); // falls back to her stock lines
    expect(data.npcs.find((n) => n.id === 'npc_aling_rosa')!.dialogue).toContain(dry);
  });

  it('wearing the necklace changes what Rosa says', () => {
    const { sim, wallet } = makeGame();
    expect(sim.npcLine('npc_aling_rosa')).not.toMatch(/alahas/);
    wallet.credit(toCentavos(1200000), 'cash'); // afford the ₱12,000 necklace
    sim.buyItem('item_necklace', 'poi_mall');
    sim.equipItem('item_necklace');
    expect(sim.npcLine('npc_aling_rosa')).toMatch(/alahas/); // kumare chismis incoming
  });

  it('small talk needs the NPC on duty at that POI', () => {
    const { sim } = makeGame();
    expect(sim.smallTalk('npc_aling_rosa', 'poi_karinderya').ok).toBe(false); // wrong POI
    // Dr. Cruz works 8–17; start of day 1 is 6:00
    expect(sim.smallTalk('npc_dr_cruz', 'poi_clinic').ok).toBe(false); // off duty at 6AM
  });

  it('a chat with Aling Rosa: +1 mood, a real line, once per day', () => {
    const { sim, needs, clock } = makeGame();
    sim.advanceMinutes(180); // 9:00 — she's on duty (6–21)
    const mood = needs.get().mood;
    const r = sim.smallTalk('npc_aling_rosa', 'poi_sari_sari');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.length).toBeGreaterThan(5);
    expect(needs.get().mood).toBe(mood + 1);
    expect(sim.smallTalk('npc_aling_rosa', 'poi_sari_sari').ok).toBe(false);
    clock.restore({ day: 2, minutes: 540, speed: 1 });
    expect(sim.smallTalk('npc_aling_rosa', 'poi_sari_sari').ok).toBe(true); // fresh day
  });
});

describe('town content invariants', () => {
  it('every NPC has at least 4 lines and a real POI', () => {
    for (const npc of data.npcs) {
      expect(npc.dialogue.length, npc.id).toBeGreaterThanOrEqual(4);
      expect(data.pois.find((p) => p.id === npc.poiId), npc.id).toBeDefined();
    }
  });

  it('the gossip table knows every kapitbahay (barangay at metro)', async () => {
    const src = await import('node:fs/promises').then((fs) => fs.readFile('src/core/social/gossip.ts', 'utf-8'));
    for (const npc of data.npcs) expect(src, npc.id).toContain(npc.id);
  });

  it('favor NPCs still gate on duty — small talk and favors agree on hours', () => {
    const { sim } = makeGame();
    // favor favor_liza_sorting requires Ate Liza at the employment center
    const favor = data.favors.find((f) => f.id === 'fav_liza_sorting');
    expect(favor?.npcId).toBe('npc_ate_liza');
    expect(sim.smallTalk('npc_ate_liza', 'poi_employment_center').ok).toBe(false); // 6AM, off duty
  });
});
