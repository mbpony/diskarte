import { describe, expect, it } from 'vitest';
import { makeGame, data } from './helpers';
import { toCentavos } from '../src/types/money';

const route = data.transport.jeepneyRoutes[0]!;
const fare = route.fareCentavos; // ₱12 per GDD §11
const rideMinutes = route.rideMinutes; // 20 per GDD §11

describe('map content (GDD §5.3)', () => {
  it('has all 15 POIs of the MVP map plus the expanded establishments (§5.3+)', () => {
    // The MVP 15, still present…
    const mvp15 = [
      'poi_home', 'poi_sari_sari', 'poi_bakery', 'poi_convenience', 'poi_commercial_strip',
      'poi_barangay_hall', 'poi_clinic', 'poi_internet_cafe', 'poi_employment_center', 'poi_karinderya',
      'poi_public_market', 'poi_tricycle_terminal', 'poi_jeepney_terminal', 'poi_rentals', 'poi_park',
    ];
    const ids = new Set(data.pois.map((p) => p.id));
    for (const id of mvp15) expect(ids.has(id)).toBe(true);
    // …plus the community build-out: chapel, plaza, school, botika, bank, police,
    // fire station, post office, gas station, water refilling, vulcanizing,
    // basketball court, laundry.
    for (const id of [
      'poi_chapel', 'poi_plaza', 'poi_school', 'poi_botika', 'poi_bank', 'poi_police',
      'poi_fire_station', 'poi_post_office', 'poi_gas_station', 'poi_water_station',
      'poi_vulcanizing', 'poi_basketball', 'poi_laundry',
    ]) {
      expect(ids.has(id)).toBe(true);
    }
    expect(data.pois.length).toBeGreaterThanOrEqual(28);
  });
  it('jeepney route has at least 3 boardable stops, all real POIs', () => {
    expect(route.stopPoiIds.length).toBeGreaterThanOrEqual(3);
    const poiIds = new Set(data.pois.map((p) => p.id));
    for (const stop of route.stopPoiIds) expect(poiIds.has(stop)).toBe(true);
  });
  it('terminals and stops match the GDD layout (both terminals exist)', () => {
    const kinds = new Map(data.pois.map((p) => [p.id, p.kind]));
    expect(kinds.get('poi_jeepney_terminal')).toBe('travel');
    expect(kinds.get('poi_tricycle_terminal')).toBe('travel');
    expect(kinds.get('poi_public_market')).toBe('market');
    expect(kinds.get('poi_park')).toBe('park');
  });
  it('every vendor slot in POIs sells at least one item', () => {
    const vendors = new Set(data.pois.flatMap((p) => p.vendorIds));
    const itemVendors = new Set(data.items.flatMap((i) => i.vendors));
    for (const v of vendors) expect(itemVendors.has(v)).toBe(true);
  });
});

describe('jeepney (GDD §11)', () => {
  it('rides a stop-to-stop hop for the fare and 20 minutes', () => {
    const { sim, wallet, clock } = makeGame();
    const before = clock.now().minutes;
    expect(sim.boardJeepney('poi_employment_center', 'poi_public_market').ok).toBe(true);
    expect(wallet.balance().cash).toBe(500000 - fare);
    expect(clock.now().minutes - before).toBe(rideMinutes);
  });

  it('boards only at route stops', () => {
    const { sim } = makeGame();
    expect(sim.boardJeepney('poi_public_market', 'poi_home').ok).toBe(false);
    expect(sim.boardJeepney('poi_public_market', 'poi_bakery').ok).toBe(false);
  });

  it('refuses off-route destinations and same-stop rides', () => {
    const { sim } = makeGame();
    expect(sim.boardJeepney('poi_gas_station', 'poi_clinic').ok).toBe(false); // silang loop ≠ san isidro loop
    expect(sim.boardJeepney('poi_clinic', 'poi_clinic').ok).toBe(false);
  });

  it('fails safely when broke', () => {
    const { sim, wallet } = makeGame();
    wallet.debit(toCentavos(500000));
    expect(sim.boardJeepney('poi_clinic', 'poi_jeepney_terminal').ok).toBe(false);
    expect(wallet.balance().cash).toBe(0);
  });

  it('fares go through the ledger', () => {
    const { sim, ledger } = makeGame();
    sim.boardJeepney('poi_clinic', 'poi_jeepney_terminal');
    expect(ledger.query().some((e) => e.kind === 'purchase' && e.amount === fare)).toBe(true);
  });
});

describe('tricycle (GDD §11: door-to-door)', () => {
  it('hires only at the tricycle terminal', () => {
    const { sim } = makeGame();
    expect(sim.tricycleHop('poi_bakery', 'poi_park').ok).toBe(false);
  });

  it('hops door-to-door for ₱15 and 5 minutes', () => {
    const { sim, wallet, clock } = makeGame();
    const before = clock.now().minutes;
    expect(sim.tricycleHop('poi_tricycle_terminal', 'poi_bakery').ok).toBe(true);
    expect(wallet.balance().cash).toBe(500000 - data.transport.tricycle.fareCentavos);
    expect(clock.now().minutes - before).toBe(data.transport.tricycle.hopMinutes);
  });

  it('refuses the terminal itself as a destination', () => {
    const { sim } = makeGame();
    expect(sim.tricycleHop('poi_tricycle_terminal', 'poi_tricycle_terminal').ok).toBe(false);
  });
});

describe('park rest (GDD §5.3 #15)', () => {
  it('restores a little mood and energy for free, costing 15 minutes', () => {
    const { sim, needs, clock, wallet } = makeGame();
    const before = clock.now().minutes;
    needs.apply({ mood: -20, energy: -30 });
    expect(sim.restAtPark('poi_park').ok).toBe(true);
    expect(needs.get().mood).toBeGreaterThan(50);
    expect(needs.get().energy).toBeGreaterThan(70);
    expect(wallet.balance().cash).toBe(500000); // free
    expect(clock.now().minutes - before).toBe(15);
  });

  it('only works at the park', () => {
    const { sim } = makeGame();
    expect(sim.restAtPark('poi_home').ok).toBe(false);
  });
});
