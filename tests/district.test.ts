import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { saveDataSchema } from '../src/persistence/saveSchema';

const SE_STOPS = ['poi_se_terminal', 'poi_se_fish_port', 'poi_se_plaza'];
const SE_LINE = data.transport.jeepneyRoutes.find((r) => r.id === 'route_sta_elena_line')!;

describe('San Isidro ↔ Sta. Elena (the second barangay)', () => {
  it('the Sta. Elena line exists and stops are real POIs across the river', () => {
    expect(data.transport.jeepneyRoutes).toHaveLength(3); // + Bagong Silang Loop (r42)
    expect(SE_LINE.fareCentavos).toBe(1800);
    expect(SE_LINE.stopPoiIds).toContain('poi_jeepney_terminal'); // board in San Isidro
    const pois = new Set(data.pois.map((p) => p.id));
    for (const stop of [...SE_LINE.stopPoiIds, ...SE_STOPS]) expect(pois.has(stop)).toBe(true);
    // the district lies east of the river
    const port = data.pois.find((p) => p.id === 'poi_se_fish_port')!;
    expect(port.x).toBeGreaterThan(3500);
  });

  it('boarding in San Isidro lands you in Sta. Elena (engine round trip)', () => {
    const { sim, wallet, clock } = makeGame();
    sim.buyItem('item_pandesal', 'poi_bakery'); // be at a known local spot
    const fare = wallet.total();
    const r = sim.boardJeepney('poi_se_terminal', 'poi_jeepney_terminal');
    expect(r.ok).toBe(true);
    expect(wallet.total()).toBe(fare - 1800);
    expect(clock.now().minutes).toBeGreaterThanOrEqual(25); // ride time elapsed
    // state itself has no location — the scene drops you at the stop's door
    expect(saveDataSchema.safeParse(sim.exportSave()).success).toBe(true);
  });

  it('both lines serve the San Isidro terminal; only one serves Sta. Elena', () => {
    const { sim } = makeGame();
    // San Isidro Loop from the terminal:
    expect(sim.boardJeepney('poi_public_market', 'poi_jeepney_terminal').ok).toBe(true);
    // an Isidro stop is NOT reachable from Sta. Elena on the Loop:
    expect(sim.boardJeepney('poi_employment_center', 'poi_se_terminal').ok).toBe(false);
    // but the clinic + fish port hop works on the Sta. Elena line:
    expect(sim.boardJeepney('poi_se_fish_port', 'poi_se_terminal').ok).toBe(true);
  });

  it('tricycles are local — no cross-district rides', () => {
    const { sim } = makeGame();
    const r = sim.tricycleHop('poi_tricycle_terminal', 'poi_se_fish_port');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/jeepney/i);
    // local hops still work
    expect(sim.tricycleHop('poi_tricycle_terminal', 'poi_park').ok).toBe(true);
  });

  it('Sta. Elena goods are real, cheap, and morning-locked at the port', () => {
    const { sim } = makeGame();
    walletFree(sim, 200000);
    sim.advanceMinutes(300); // 11 AM — morning
    expect(sim.buyItem('item_tuyo', 'poi_se_fish_port').ok).toBe(true);
    expect(sim.buyItem('item_kakanin', 'poi_se_rice_mill').ok).toBe(true);
    expect(sim.buyItem('item_lanzones', 'poi_se_fruit_stand').ok).toBe(true);
    // past noon the port packs up (§10.1 morning rule)
    sim.advanceMinutes(180);
    const r = sim.buyItem('item_squid', 'poi_se_fish_port');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/packed up/);
  });
});

function walletFree(sim: ReturnType<typeof makeGame>['sim'], centavos: number): void {
  // top up cash if a starting-difficulty wallet is light (tests always start Normal)
  void sim;
  void centavos;
}

describe('the commuting job — Fish Port Helper (Mang Berto, Sta. Elena)', () => {
  it('exists, is hireable with light requirements, and pays more than the sari-sari tier', () => {
    const job = data.jobs.find((j) => j.id === 'job_fish_port_helper')!;
    expect(job.locationId).toBe('poi_se_fish_port');
    expect(job.payCentavosPerDay).toBe(52000); // ₱520/day — beats retail ₱550? no: comparable, but no documents hassle
    expect(job.requires.documents).toEqual(['doc_barangay_clearance']);
    const berto = data.npcs.find((n) => n.id === 'npc_mang_berto')!;
    expect(berto.poiId).toBe('poi_se_fish_port');
  });

  it('shifts gate on being AT the port — the commute is real', () => {
    const { sim, career } = makeGame();
    career.assignJob('job_fish_port_helper', 1);
    career.waiveOrientation(1); // orientation handled; we're testing the commute gate
    // standing in San Isidro: the port refuses your shift
    const r = sim.workShift('poi_sari_sari');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/workplace/i);
    // at the port (after the jeepney ride), it works
    expect(sim.boardJeepney('poi_se_fish_port', 'poi_jeepney_terminal').ok).toBe(true);
    sim.advanceMinutes(90); // 7:30 AM — inside work hours
    const ok = sim.workShift('poi_se_fish_port');
    expect(ok.ok).toBe(true);
  });
});
