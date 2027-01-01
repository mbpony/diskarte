import { useState } from 'react';
import { actions, useGameStore } from '../state/store';
import { CROPS, cropById, isGrown, type FarmPlot } from '../game/farming';
import { BABOY_READY_DAYS, BABOY_SELL_PRICE, MANOK_CAP, MANOK_PRICE, BABOY_CAP, BABOY_PRICE, type BakuranState } from '../game/bakuran';
import type { OrderBoard } from '../game/orders';
import { LOVED, FRIENDSHIP_MAX, TIERS } from '../game/friends';
import { SUKI_POINTS } from '../game/suki';
import { MarketIntel } from './MarketIntel';
import { BankSection } from './BankSection';
import { MallSection } from './MallSection';
import { WardrobeSection } from './WardrobeSection';
import { interiorFor } from '../game/interiors';
import { ChapelSection } from './ChapelSection';
import { RecreationSection } from './RecreationSection';
import { catalogForPoi } from '../core/economy/shop';
import { EDUCATION_LABELS, EDUCATION_SESSIONS_NEEDED } from '../core/career/career';
import { formatPeso, formatPesoShort, toCentavos } from '../types/money';
import type { FavorData } from '../data/types';

const KIND_CHIP: Record<string, string> = {
  home: 'bg-emerald-500/20 text-[#2f7d46]',
  shop: 'bg-amber-500/20 text-[#b45309]',
  documents: 'bg-sky-500/20 text-sky-200',
  job_board: 'bg-pink-500/20 text-pink-200',
  travel: 'bg-[#e6d2a6] text-[#6b4226]',
  market: 'bg-lime-500/20 text-lime-200',
  convenience: 'bg-yellow-500/20 text-yellow-200',
  services: 'bg-cyan-500/20 text-cyan-200',
  rentals: 'bg-orange-500/20 text-orange-200',
  park: 'bg-green-500/20 text-green-200',
  civic: 'bg-indigo-500/20 text-indigo-200',
  school: 'bg-orange-500/20 text-orange-200',
  mall: 'bg-fuchsia-500/20 text-fuchsia-200',
  recreation: 'bg-lime-500/20 text-lime-200',
};

export function InteractionModal(): JSX.Element | null {
  const activePoiId = useGameStore((s) => s.activePoiId);
  const { data, career, documents, sim, scheduler, clock } = useGameStore.getState();
  if (!activePoiId) return null;
  const poi = data.pois.find((p) => p.id === activePoiId);
  if (!poi) return null;
  // §10.1: wet-market stalls trade mornings only (reuses `hour` computed below).

  const catalog = catalogForPoi(poi, data.items);
  const docsHere = data.documents.filter((d) => d.sourcePoiId === poi.id);
  const trainingHere = data.training.filter((t) => t.poiId === poi.id);
  const currentJob = sim.currentJobData();
  const canWorkHere = currentJob !== null && currentJob.locationId === poi.id;
  const promotionEligible = sim.promotionEligible();
  const promotionGaps = sim.promotionSkillGaps();

  // Who's on shift here right now, and what do they say?
  const now = clock.now();
  const hour = Math.floor((now.minutes % 1440) / 60);
  const marketOpen = hour < 12; // §10.1 morning stock
  const npcIds = scheduler.atPoi(poi.id, hour);
  const speaker = npcIds.length > 0 ? data.npcs.find((n) => n.id === npcIds[0]) : undefined;
  const dialogueLine = speaker ? sim.npcLine(speaker.id) : null;
  const favorHere = speaker ? data.favors.find((f) => f.npcId === speaker.id) : undefined;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={() => actions.closePoi()}
      role="dialog"
      aria-label={poi.name}
    >
      <div
        className="max-h-[86dvh] w-[min(94vw,32rem)] overflow-y-auto rounded-xl border border-[#4a2c14]/35 bg-[#16241d] p-3 shadow-2xl sm:p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="mb-3 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">{poi.name}</h2>
              <span className={`rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide ${KIND_CHIP[poi.kind]}`}>
                {poi.kind.replace('_', ' ')}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#6b4226]">{poi.description}</p>
            {interiorFor(poi.id) && (
              <button
                className="mt-2 w-full rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-bold text-[#b45309] transition hover:bg-amber-400/20 active:scale-[0.98]"
                onClick={() => actions.enterInterior(poi.id)}
              >
                🚪 Pumasok — paminsahang interior view
              </button>
            )}
          </div>
          <button
            className="rounded px-2 py-1 text-[#6b4226] hover:bg-[#e6d2a6] hover:text-[#4a2c14]"
            onClick={() => actions.closePoi()}
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        {speaker && dialogueLine && (
          <blockquote className="mb-3 rounded-lg bg-black/25 p-3 text-sm italic text-[#4a2c14]">
            “{dialogueLine}”
            <span className="mt-1 flex items-center justify-between gap-2">
              <span className="text-[11px] not-italic text-[#8a6a45]">
                — {speaker.name}, {speaker.role}
              </span>
              <button
                className="rounded bg-[#e6d2a6] px-2 py-0.5 text-[10px] font-semibold hover:bg-[#dcc694]"
                onClick={() => actions.smallTalk(speaker.id)}
                title="Small talk — once a day, +1 mood"
              >
                Kamustahin
              </button>
            </span>
          </blockquote>
        )}

        {speaker && <GiftSection npcId={speaker.id} poiId={poi.id} />}

        {speaker && favorHere && <FavorCard favor={favorHere} poiId={poi.id} />}

        {canWorkHere && currentJob && (
          <Section title={`Your job — ${currentJob.title}`}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">
                Shift {currentJob.hoursPerDay}h · 7:00 AM–6:00 PM · {formatPesoShort(toCentavos(currentJob.payCentavosPerDay ?? Math.round((currentJob.payCentavosPerMonth ?? 0) / 22)))}/day
              </span>
              {sim.orientationComplete() ? (
                <ActionButton label="Work shift" onClick={() => actions.run((s) => s.workShift(poi.id), 'pay')} />
              ) : (
                <ActionButton label={`Orientation (${sim['deps'].career.orientationDone}/${currentJob.orientationDays ?? 1})`} onClick={() => actions.run((s) => s.attendOrientation(poi.id))} />
              )}
            </div>
            {!sim.orientationComplete() && (
              <p className="mt-1.5 text-[11px] text-[#b45309]">
                Attend {currentJob.orientationDays} day{currentJob.orientationDays > 1 ? 's' : ''} of orientation before your first shift.
              </p>
            )}
            {!useGameStore.getState().career.currentJob()?.promoted && promotionGaps.length > 0 && currentJob.promotion && (
              <p className="mt-1.5 text-[11px] text-[#8a6a45]">
                Ladder to <strong>{currentJob.promotion.title}</strong>: needs{' '}
                {promotionGaps.map((g) => `${g.label} ${g.have}% → ${g.need}%`).join(', ')} — train at the
                center, or study at the barangay school.
              </p>
            )}
            {promotionEligible && currentJob.promotion && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded border border-amber-400/30 bg-amber-400/10 p-2 text-xs">
                <span>
                  <strong className="text-[#b45309]">Promotion available:</strong> {currentJob.promotion.title}
                  {' · '}
                  {formatPesoShort(toCentavos(currentJob.promotion.payCentavosPerDay ?? Math.round((currentJob.promotion.payCentavosPerMonth ?? 0) / 22)))}/day
                </span>
                <ActionButton label="Accept" onClick={() => actions.run((s) => s.acceptPromotion(), 'promote')} />
              </div>
            )}
          </Section>
        )}

        {poi.kind === 'job_board' && <JobBoard />}

        {trainingHere.length > 0 && (
          <Section
            title={`Training · education: ${EDUCATION_LABELS[career.skills.educationTier]} (${career.educationProgress}/${EDUCATION_SESSIONS_NEEDED} to next tier)`}
          >
            <ul className="space-y-1.5">
              {trainingHere.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {t.name}
                    <span className="ml-2 text-xs text-[#8a6a45]">
                      {formatPesoShort(toCentavos(t.costCentavos))} · ~{t.durationMinutes} min
                      {t.skill ? ` · +${Math.round(t.skillGain * 100)}% ${t.skill}` : ' · toward next tier'}
                    </span>
                  </span>
                  <ActionButton label="Train" onClick={() => actions.run((s) => s.train(t.id, poi.id))} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {catalog.length > 0 && (
          <Section title="For sale">
            {poi.kind === 'market' && marketOpen && (
              <p className="mb-2 text-[11px] text-[#b45309]/80">
                🌅 Morning stock — stalls close at 12:00. Buy ×5 for the bulk price (−10%).
              </p>
            )}
            {poi.kind === 'market' && !marketOpen && (
              <p className="mb-2 text-[11px] text-[#8a6a45]">
                🧺 The vendors have packed up — back tomorrow morning.
              </p>
            )}
            <ul className="space-y-1.5">
              {catalog.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {item.name}
                    <span className="ml-2 text-xs text-[#8a6a45]">
                      {formatPesoShort(sim.priceOf(item.id))}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {poi.kind === 'market' && marketOpen && (
                      <ActionButton
                        label="×5 −10%"
                        onClick={() => actions.buyItemBulk(item.id, poi.id, 5)}
                      />
                    )}
                    {(!poi.kind || poi.kind !== 'market' || marketOpen) && (
                      <ActionButton
                        label="Buy"
                        onClick={() => actions.run((s) => s.buyItem(item.id, poi.id), 'coin')}
                      />
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {docsHere.length > 0 && (
          <Section title="Documents">
            <ul className="space-y-1.5">
              {docsHere.map((doc) => {
                const owned = documents.isOwned(doc.id);
                const pending = documents.pendingList().find((p) => p.documentId === doc.id);
                return (
                  <li key={doc.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      {doc.name}
                      <span className="ml-2 text-xs text-[#8a6a45]">
                        {formatPesoShort(toCentavos(doc.costCentavos))} · ~{doc.durationMinutes} min
                        {doc.waitDays > 0 ? ` · ready in ${doc.waitDays} day${doc.waitDays > 1 ? 's' : ''}` : ''}
                      </span>
                    </span>
                    {owned ? (
                      <span className="text-xs font-semibold text-emerald-300">✓ Owned</span>
                    ) : pending ? (
                      <span className="text-xs text-[#b45309]">Arrives Day {pending.readyDay}</span>
                    ) : (
                      <ActionButton label="Get" onClick={() => actions.run((s) => s.acquireDocument(doc.id))} />
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {(poi.kind === 'home' || poi.id === 'poi_se_homes') && (
          <Section title="Rest">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">Sleep until 6:00 AM. Restores energy, autosaves, bills get settled at midnight.</span>
              <ActionButton label="Sleep" onClick={() => actions.sleep()} />
            </div>
          </Section>
        )}

        {poi.kind === 'travel' && <TransportSection poiId={poi.id} />}
        {['poi_metro_seaport', 'poi_isla_ferry'].includes(poi.id) && (
          <section className="mt-3 rounded-lg bg-cyan-500/10 p-3 ring-1 ring-cyan-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-cyan-200">Barko — dagat-agos papuntang isla</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">
                {poi.id === 'poi_metro_seaport'
                  ? '₱150, 45 minuto sa dagat patungong Isla Bituin. 5AM–9PM.'
                  : '₱150 pabalik ng Metropolis. May uumpog na bunton sa daungan.'}
              </span>
              <button
                className="shrink-0 rounded bg-cyan-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-cyan-400"
                onClick={() => actions.rideFerry()}
              >
                🚢 Sakay
              </button>
            </div>
          </section>
        )}
        {['poi_metro_airport', 'poi_isla_airstrip'].includes(poi.id) && (
          <section className="mt-3 rounded-lg bg-orange-500/10 p-3 ring-1 ring-orange-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-orange-200">Eroplano — 25 minuto sa himpapawid</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">
                {poi.id === 'poi_metro_airport'
                  ? '₱800 — tumakbo sa runway, umangat, Isla Bituin. 6AM–8PM.'
                  : '₱800 pabalik ng Paliparan ng Metropolis. Bitawan ang seatbelt.'}
              </span>
              <button
                className="shrink-0 rounded bg-orange-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-orange-400"
                onClick={() => actions.ridePlane()}
              >
                ✈️ Lipad
              </button>
            </div>
          </section>
        )}
        {poi.id === 'poi_isla_lighthouse' && (
          <section className="mt-3 rounded-lg bg-emerald-500/10 p-3 ring-1 ring-emerald-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#2f7d46]">Parola — bubong ng isla</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">Magpahinga 15 minuto — kumikinang ang buong kipot mula rito.</span>
              <button
                className="shrink-0 rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-emerald-400"
                onClick={() => actions.run((s) => s.restAtPark('poi_isla_lighthouse'))}
              >
                🌤️ Pahinga
              </button>
            </div>
          </section>
        )}
        {poi.id === 'poi_bukid' && <FarmSection />}
        {poi.id === 'poi_bukid' && <BakuranSection />}
        {['poi_karinderya', 'poi_se_karinderya'].includes(poi.id) && <OrderBoardSection />}
        {poi.id === 'poi_public_market' && <ProduceMarketSection />}
        {['poi_commuter_san_isidro', 'poi_commuter_sta_elena'].includes(poi.id) && (
          <section className="mt-3 rounded-lg bg-emerald-500/10 p-3 ring-1 ring-emerald-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#2f7d46]">Bituin Commuter — matinik na riles sa tabi ng bukid</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">
                {poi.id === 'poi_commuter_san_isidro'
                  ? '₱40, 18 minuto sa elevated na riles — Sta. Elena na agad. 5AM–10PM.'
                  : '₱40 pabalik ng San Isidro. Mabilis pa sa jeepney, presyong probinsya.'}
              </span>
              <button
                className="shrink-0 rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-emerald-400"
                onClick={() => actions.rideCommuter()}
              >
                🚆 Sakay
              </button>
            </div>
          </section>
        )}
        {['poi_metro_lrt_market', 'poi_metro_lrt_tech', 'poi_metro_lrt_office'].includes(poi.id) && (
          <section className="mt-3 rounded-lg bg-emerald-500/10 p-3 ring-1 ring-emerald-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#2f7d46]">LRT circulator — banoy na paikot ng distrito</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">₱15, 8 minuto — susunod na stop ang makikita mo sa riles.</span>
              <button
                className="shrink-0 rounded bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-emerald-400"
                onClick={() => actions.rideLrt()}
              >
                🚋 Sakay
              </button>
            </div>
          </section>
        )}
        {(poi.id === 'poi_metro_subway_central' || poi.id === 'poi_metro_subway_east') && (
          <section className="mt-3 rounded-lg bg-indigo-500/10 p-3 ring-1 ring-indigo-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-200">Subway express — sa ilalim ng lungsod</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">
                {poi.id === 'poi_metro_subway_central'
                  ? '₱20, 10 minuto — deretso Tala East. Bababa ka sa hagdan.'
                  : '₱20 pauwing Central. Kitang-kita ang tren sa tunnel.'}
              </span>
              <button
                className="shrink-0 rounded bg-indigo-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-indigo-400"
                onClick={() => actions.rideSubway()}
              >
                🚇 Sakay
              </button>
            </div>
          </section>
        )}
        {(poi.id === 'poi_mrt_san_isidro' || poi.id === 'poi_metro_central') && (
          <section className="mt-3 rounded-lg bg-sky-500/10 p-3 ring-1 ring-sky-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-sky-200">MRT — riles papuntang Metropolis</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">
                {poi.id === 'poi_mrt_san_isidro'
                  ? '₱35, 14 minuto — daan tungong city ng trabaho. 5AM–10PM.'
                  : '₱35 pauwi sa San Isidro. Laging may dumarating na tren.'}
              </span>
              <button
                className="shrink-0 rounded bg-sky-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-sky-400"
                onClick={() => actions.rideMrt()}
              >
                🚈 Sakay
              </button>
            </div>
          </section>
        )}
        {(poi.id === 'poi_dock_west' || poi.id === 'poi_dock_east') && (
          <section className="mt-3 rounded-lg bg-sky-500/10 p-3 ring-1 ring-sky-400/30">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-sky-200">Bangka crossing</h3>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">Ilog crossing — ₱8, 8 minutes ng hangin. 5:00 AM – 7:00 PM lang.</span>
              <button
                className="shrink-0 rounded bg-sky-500 px-3 py-1.5 text-xs font-bold text-[#4a2c14] hover:bg-sky-400"
                onClick={() => actions.rideBangka()}
              >
                ⛴️ Sakay
              </button>
            </div>
          </section>
        )}
        {poi.kind === 'market' && <MarketIntel />}
        {poi.id === 'poi_bank' && <BankSection />}
        {poi.id === 'poi_mall' && <MallSection />}
        {(poi.kind === 'home' || poi.id === 'poi_se_homes') && <WardrobeSection />}

        {(poi.id === 'poi_chapel' || poi.id === 'poi_se_chapel') && <ChapelSection poiId={poi.id} />}
        {(poi.id === 'poi_basketball' || poi.id === 'poi_se_basketball' || poi.kind === 'recreation' || poi.id === 'poi_se_fish_port') && (
          <RecreationSection poiId={poi.id} />
        )}

        {poi.kind === 'park' && (poi.id === 'poi_park' || poi.id.includes('plaza')) && (
          <Section title="Public park">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#4a2c14]">Sit on a bench — free. 15 minutes, some mood and energy back. Fiesta grounds.</span>
              <ActionButton label="Rest" onClick={() => actions.restAtPark()} />
            </div>
          </Section>
        )}

        {poi.kind === 'rentals' && (
          <p className="rounded bg-[#efdbab] p-3 text-xs text-[#8a6a45]">
            Rooms and apartments — renting your own place arrives in a later milestone (§9).
          </p>
        )}

        {catalog.length === 0 && docsHere.length === 0 && trainingHere.length === 0
          && !['job_board', 'home', 'travel', 'park', 'rentals'].includes(poi.kind)
          && !canWorkHere && (
          <p className="rounded bg-[#efdbab] p-3 text-xs text-[#8a6a45]">Nothing to do here yet.</p>
        )}

        <p className="mt-3 text-[10px] text-[#8a6a45]">
          Press E or click outside to close · {career.currentJob() ? 'employed' : 'unemployed'} · documents owned: {documents.ownedList().length}
        </p>
      </div>
    </div>
  );
}

function FavorCard({ favor, poiId }: { favor: FavorData; poiId: string }): JSX.Element {
  const { favors, inventory, data, clock } = useGameStore.getState();
  const day = clock.now().day;
  const active = favors.isActive(favor.id);
  const available = favors.isAvailable(favor.id, day);
  const readyDay = favors.cooldownReadyDay(favor.id);
  const itemName = favor.requiredItemId
    ? data.items.find((i) => i.id === favor.requiredItemId)?.name
    : undefined;
  const hasItem = favor.requiredItemId ? inventory.has(favor.requiredItemId, 1) : false;

  return (
    <Section title={`Pabor — ${favor.title}`}>
      <p className="text-xs text-[#6b4226]">{favor.description}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        {active ? (
          <ActionButton
            label="Complete"
            onClick={() => actions.run((s) => s.completeFavor(favor.id, poiId))}
          />
        ) : available ? (
          <ActionButton
            label="Accept"
            onClick={() => actions.run((s) => s.acceptFavor(favor.id, poiId))}
          />
        ) : (
          <span className="text-xs text-[#8a6a45]">Back on Day {readyDay}</span>
        )}
        <span className="text-[11px] text-[#8a6a45]">
          +{Math.round(favor.rewardReputation * 100)}% rep
          {favor.rewardHunger > 0 ? ' · free meal' : ''}
          {favor.cashRewardCentavos > 0 ? ` · ${formatPesoShort(toCentavos(favor.cashRewardCentavos))}` : ''}
        </span>
      </div>
      {active && favor.kind === 'item' && itemName && (
        <p className={`mt-2 text-[11px] ${hasItem ? 'text-emerald-300' : 'text-[#b45309]'}`}>
          {hasItem ? `✓ ${itemName} ready to hand over` : `Buy ${itemName} first, then come back`}
        </p>
      )}
    </Section>
  );
}

function TransportSection({ poiId }: { poiId: string }): JSX.Element {
  const { data } = useGameStore.getState();
  // Every line serving this stop gets its own ride board.
  const routes = data.transport.jeepneyRoutes.filter((r) => r.stopPoiIds.includes(poiId));
  const isTricycleTerminal = poiId === 'poi_tricycle_terminal';
  const poiName = (id: string): string => data.pois.find((p) => p.id === id)?.name ?? id;
  return (
    <>
      {routes.map((route) => (
        <Section
          key={route.id}
          title={`Jeepney — ${route.name} · ${formatPesoShort(toCentavos(route.fareCentavos))} / ${route.rideMinutes} min`}
        >
          <ul className="space-y-1.5">
            {route.stopPoiIds.filter((s) => s !== poiId).map((stop) => (
              <li key={stop} className="flex items-center justify-between gap-2 text-sm">
                <span>{poiName(stop)}</span>
                <ActionButton label="Ride" onClick={() => actions.rideJeepney(stop)} />
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[11px] text-[#8a6a45]">Full loop: {route.loopMinutes} min. Fares rise with fuel price events (later milestone).</p>
        </Section>
      ))}
      {isTricycleTerminal && (
        <Section
          title={`Tricycle — door-to-door · ${formatPesoShort(toCentavos(data.transport.tricycle.fareCentavos))} / ${data.transport.tricycle.hopMinutes} min`}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {data.pois
              .filter((p) => p.id !== poiId && p.kind !== 'travel')
              .map((p) => (
                <button
                  key={p.id}
                  className="rounded bg-[#e6d2a6] px-2 py-1.5 text-left text-xs hover:bg-[#dcc694]"
                  onClick={() => actions.tricycleHop(p.id)}
                >
                  {p.name}
                </button>
              ))}
          </div>
        </Section>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="mb-3 rounded-lg bg-[#efdbab] p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6b4226]">{title}</h3>
      {children}
    </section>
  );
}

function ActionButton({ label, onClick }: { label: string; onClick: () => void }): JSX.Element {
  // compact, thumb-friendly: used across every POI section.
  return (
    <button
      className="rounded bg-amber-400 px-3 py-1.5 text-xs font-bold text-black shadow hover:bg-amber-300 active:bg-amber-500"
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function JobBoard(): JSX.Element {
  const { data, documents, career } = useGameStore.getState();
  const lastOutcome = useGameStore((s) => s.lastOutcome);
  const assignment = career.currentJob();
  return (
    <Section title="Job board">
      <ul className="space-y-2">
        {data.jobs.map((job) => {
          const employer = data.npcs.find((n) => n.id === job.employerId);
          const eduOk = career.skills.educationTier >= job.requires.educationTier;
          const outcome = lastOutcome && lastOutcome.jobId === job.id ? lastOutcome : null;
          const isCurrentJob = assignment?.jobId === job.id;
          const pay =
            job.payCentavosPerDay !== undefined
              ? `${formatPesoShort(toCentavos(job.payCentavosPerDay))}/day`
              : `${formatPesoShort(toCentavos(job.payCentavosPerMonth ?? 0))}/mo`;
          return (
            <li key={job.id} className="rounded border border-[#4a2c14]/35 bg-black/20 p-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold">{job.title}</span>
                <span className="text-xs text-emerald-300">{pay}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#8a6a45]">
                {employer?.name ?? job.employerId} · {job.hoursPerDay}h/day · {job.payFrequency.replace('_', '-')}
              </p>
              <p className="mt-1 text-[11px] text-[#6b4226]">
                Needs: {EDUCATION_LABELS[job.requires.educationTier] ?? `Tier ${job.requires.educationTier}`}
                <span className={eduOk ? 'text-emerald-300' : 'text-[#b3382f]'}> {eduOk ? '✓' : '✗'} </span>
                {' · '}
                {job.requires.documents.map((docId) => {
                  const name = data.documents.find((d) => d.id === docId)?.name ?? docId;
                  const has = documents.isOwned(docId);
                  return (
                    <span key={docId} className={has ? 'text-emerald-300' : 'text-[#b3382f]'}>
                      {name} {has ? '✓' : '✗'}{' '}
                    </span>
                  );
                })}
              </p>
              {outcome && (
                <p
                  className={`mt-2 rounded p-2 text-[11px] ${
                    outcome.accepted ? 'bg-emerald-500/15 text-[#2f7d46]' : 'bg-rose-500/15 text-[#b3382f]'
                  }`}
                >
                  <strong>{outcome.accepted ? 'Hired!' : 'Not hired.'}</strong> {outcome.reason}
                  <span className="block text-[#8a6a45]">{outcome.breakdown}</span>
                </p>
              )}
              <div className="mt-2">
                {isCurrentJob ? (
                  <span className="text-xs font-semibold text-emerald-300">You work here</span>
                ) : (
                  <span className="flex items-center gap-2">
                    {job.applicationFeeCentavos ? (
                      <span className="rounded bg-[#e6d2a6] px-1.5 py-0.5 text-[11px] text-[#b45309]">
                        fee {formatPesoShort(toCentavos(job.applicationFeeCentavos))} · 30 min
                      </span>
                    ) : (
                      <span className="rounded bg-[#e6d2a6] px-1.5 py-0.5 text-[11px] text-[#8a6a45]">
                        free · 30 min
                      </span>
                    )}
                    <ActionButton label="Apply" onClick={() => actions.applyToJob(job.id)} />
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

// 🌾 Bukid: the Stardew loop — plow, plant, water, harvest. Weather-aware:
// shows tomorrow's forecast so bagyo nights (free watering!) feel earned.
function FarmSection(): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const [seedCrop, setSeedCrop] = useState<string>('kangkong');
  const plots = sim.farmPlots();
  const forecast = sim.forecastTomorrow();
  const seedCount = (cropId: string): number => {
    const c = cropById(cropId);
    return c ? sim.seedCount(cropId) : 0;
  };
  const plotLine = (p: FarmPlot, i: number): JSX.Element => {
    const crop = p.cropId ? cropById(p.cropId) : null;
    const state = (() => {
      if (p.t === 'grass') return { chip: '🟩 damo', tone: 'bg-white/5' };
      if (p.t === 'tilled') return { chip: '🟫 lupa', tone: 'bg-amber-900/30' };
      if (isGrown(p)) return { chip: `🌾 ${crop?.name ?? ''} — handa!`, tone: 'bg-emerald-600/30' };
      return {
        chip: p.watered
          ? `🌱 ${crop?.name ?? ''} ✓ nadilig · ${p.growth}/${crop?.growDays ?? '?'} araw`
          : `🌱 ${crop?.name ?? ''} · ${p.growth}/${crop?.growDays ?? '?'} araw — uhaw`,
        tone: p.watered ? 'bg-sky-600/20' : 'bg-amber-800/30',
      };
    })();
    return (
      <div key={i} className={`rounded-lg p-2 ${state.tone}`}>
        <p className="text-[11px] font-semibold text-white/85">Lote {i + 1} · {state.chip}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {p.t === 'grass' && (
            <button className="rounded bg-amber-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-600" onClick={() => actions.run((s) => s.tillPlot(i))}>🪓 Araro</button>
          )}
          {p.t === 'tilled' && (
            <button
              className="rounded bg-green-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-green-600 disabled:opacity-40"
              disabled={seedCount(seedCrop) === 0}
              onClick={() => actions.run((s) => s.plantPlot(i, seedCrop))}
            >
              🌱 Tanim: {cropById(seedCrop)?.name} ({seedCount(seedCrop)} binhi)
            </button>
          )}
          {p.t === 'planted' && !isGrown(p) && !p.watered && (
            <button className="rounded bg-sky-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-600" onClick={() => actions.run((s) => s.waterPlot(i))}>💧 Dilig</button>
          )}
          {p.t === 'planted' && isGrown(p) && (
            <button className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-500" onClick={() => actions.run((s) => s.harvestPlot(i))}>🌾 Anihin</button>
          )}
        </div>
      </div>
    );
  };
  return (
    <section className="mt-3 rounded-lg bg-emerald-500/10 p-3 ring-1 ring-emerald-400/30">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-emerald-200">Bukid ng Pamilya — tanim, diligan, anihin</h3>
      <p className="mb-1.5 text-[11px] text-white/60">
        Bukas: {forecast.raining ? '🌧️ bagyo — libreng dilig sa lahat ng lote!' : '☀️ maaraw — diligin mo ang mga lote.'}
        {' '}Binhi mabili sa sari-sari store 🏪
      </p>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {CROPS.map((c) => (
          <button
            key={c.id}
            className={`rounded px-2 py-1 text-[11px] font-bold ${seedCrop === c.id ? 'bg-amber-400 text-black' : 'bg-black/30 text-white/80 hover:bg-black/20'}`}
            onClick={() => setSeedCrop(c.id)}
          >
            {c.name} · ₱{(c.seedCostCentavos / 100).toFixed(0)} → ₱{(c.sellCentavos / 100).toFixed(0)} · {c.growDays}d ({seedCount(c.id)})
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">{plots.map(plotLine)}</div>
    </section>
  );
}

// 💰 Palengke: sell everything the farm grew in one tap.
function ProduceMarketSection(): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const rows = sim.produceCounts();
  const total = rows.reduce((s, r) => s + r.valueCentavos, 0);
  return (
    <section className="mt-3 rounded-lg bg-amber-500/10 p-3 ring-1 ring-amber-400/30">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-200">Talipapa — benta ng ani</h3>
      {rows.length === 0 ? (
        <p className="text-[11px] text-white/60">Wala pang ani sa backpack. Sa bukid ka muna magtanim 🌾</p>
      ) : (
        <>
          <p className="text-[11px] text-white/70">
            {rows.map((r) => `${r.qty}× ${r.name}`).join(', ')} — kabuuan ≈ {formatPeso(toCentavos(total))}
          </p>
          <button
            className="mt-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-bold text-black hover:bg-amber-400"
            onClick={() => actions.run((s) => s.sellProduce())}
          >
            💰 Benta lahat
          </button>
        </>
      )}
    </section>
  );
}

// 🐔 Bakuran: manok (eggs daily when fed) at baboy (6 fed days → bilihan).
// Feeding prefers commercial feeds, falls back to harvest produce.
function BakuranSection(): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const b: BakuranState = sim.bakuranState();
  return (
    <section className="mt-3 rounded-lg bg-sky-500/10 p-3 ring-1 ring-sky-400/30">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-sky-200">Bakuran — manok at baboy</h3>
      <p className="mb-1.5 text-[11px] text-white/60">Pakain araw-araw (feeds o ani) — gutom = walang produksyon. Itlog mabibili ipagbenta sa palengke.</p>
      <div className="space-y-1.5">
        <div className="rounded-lg bg-black/25 p-2">
          <p className="text-[11px] font-semibold text-white/85">🐔 Manok — {b.manok}/{MANOK_CAP} · {b.manokFed ? 'nakakain na today ✓' : 'gutom pa'}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button className="rounded bg-sky-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-600" onClick={() => actions.run((s) => s.feedManok())}>🌽 Pakain</button>
            <button className="rounded bg-amber-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-600" onClick={() => actions.run((s) => s.buyManok())}>Bumili ₱{(MANOK_PRICE / 100).toFixed(0)}</button>
          </div>
        </div>
        {b.baboy.map((pig, i) => (
          <div key={i} className="rounded-lg bg-black/25 p-2">
            <p className="text-[11px] font-semibold text-white/85">🐷 Baboy {i + 1} — timbang {pig.weight}/{BABOY_READY_DAYS} · {pig.fedToday ? 'kumakain ✓' : 'gutom'}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {!pig.fedToday && pig.weight < BABOY_READY_DAYS && (
                <button className="rounded bg-sky-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-600" onClick={() => actions.run((s) => s.feedBaboy(i))}>🌽 Pakain</button>
              )}
              {pig.weight >= BABOY_READY_DAYS && (
                <button className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-500" onClick={() => actions.run((s) => s.sendBaboy(i))}>💰 Ipadala sa bilihan ₱{(BABOY_SELL_PRICE / 100).toFixed(0)}</button>
              )}
            </div>
          </div>
        ))}
        {b.baboy.length < BABOY_CAP && (
          <button className="rounded bg-amber-700 px-2 py-1 text-[11px] font-bold text-white hover:bg-amber-600" onClick={() => actions.run((s) => s.buyBaboy())}>🐷 Bumili ng baboy ₱{(BABOY_PRICE / 100).toFixed(0)}</button>
        )}
      </div>
    </section>
  );
}

// 🍲 Luto ng Araw: the karinderya order board — premium pay for fresh harvest.
function OrderBoardSection(): JSX.Element {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const board: OrderBoard = sim.ordersBoard();
  const rows = board.rows.map((r, i) => {
    const crop = cropById(r.cropId);
    const have = crop ? sim.produceCounts().find((x) => x.itemId === crop.produceItemId)?.qty ?? 0 : 0;
    const total = crop ? Math.round((crop.sellCentavos * r.qty * (10000 + r.bonusBps)) / 10000) : 0;
    return { r, i, crop, have, total };
  });
  return (
    <section className="mt-3 rounded-lg bg-orange-500/10 p-3 ring-1 ring-orange-400/30">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-orange-200">Luto ng Araw — Order Board (Day {board.day})</h3>
      <p className="mb-1.5 text-[11px] text-white/60">+50% premium sa presyo ng palengke — galing sa bukid, luto sa karinderya.</p>
      <div className="space-y-1.5">
        {rows.map(({ r, i, crop, have, total }) => (
          <div key={i} className={`rounded-lg p-2 ${r.done ? 'bg-emerald-600/20' : 'bg-black/25'}`}>
            <p className="text-[11px] font-semibold text-white/85">
              {r.done ? '✅' : '🍲'} {crop?.name} ×{r.qty} — {formatPeso(toCentavos(total))}
              {!r.done && <span className="text-white/50"> (meron ka: {have})</span>}
            </p>
            {!r.done && (
              <button
                className="mt-1.5 rounded bg-orange-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-orange-500 disabled:opacity-40"
                disabled={have < r.qty}
                onClick={() => actions.run((s) => s.fulfillOrder(i))}
              >
                🍳 I-fulfill
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// 💛 Kaibigan: friendship meter + gifting — regaluhan mo ng sariling ani ang NPC.
function GiftSection({ npcId, poiId }: { npcId: string; poiId: string }): JSX.Element | null {
  useGameStore((s) => s.frame);
  const { sim } = useGameStore.getState();
  const f = sim.friendshipFor(npcId);
  const items = sim.giftableItems();
  const lovedSet = new Set(LOVED[npcId] ?? []);
  const rank = (i: { itemId: string; produce: boolean; food: boolean }): number =>
    lovedSet.has(i.itemId) ? 0 : i.produce ? 1 : i.food ? 2 : 3;
  const giftable = items.filter((i) => i.qty > 0).sort((a, b) => rank(a) - rank(b));
  if (giftable.length === 0 && f.points === 0) return null; // nothing to give yet
  const loved = LOVED[npcId] ?? [];
  const nextTier = TIERS.find((t) => t.min > f.points);
  return (
    <section className="mb-3 rounded-lg border border-[#c9b287] bg-[#f3e7c9] p-3">
      <h3 className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wide text-[#4a2c14]">
        <span>💛 Kaibigan</span>
        <span className="normal-case text-[#8a6a45]">{f.tierName}</span>
      </h3>
      <div className="mb-1 h-2 overflow-hidden rounded-full bg-[#e0cfa4] ring-1 ring-[#c9b287]">
        <div className="h-full bg-[#d99a3d]" style={{ width: `${(f.points / FRIENDSHIP_MAX) * 100}%` }} />
      </div>
      <p className="mb-2 text-[10px] text-[#8a6a45]">
        {f.points}/{FRIENDSHIP_MAX} puntos
        {nextTier ? ` · ${nextTier.min - f.points} pa para sa “${nextTier.name}” (may regalo!)` : ' · pinakamataas na!'}
        {f.giftedToday ? ' · nabigyan na ngayong araw ✓' : ''}
      </p>
      <p className="mb-2 text-[10px] font-semibold text-[#8a4a58]">
        {f.points >= SUKI_POINTS
          ? '✨ Suki ka na — −10% sa bilihin dito, at may pasalubong na feeds paminsan-minsan!'
          : `✨ ${SUKI_POINTS - f.points} puntos pa para maging suki (−10% sa tindahan)`}
      </p>
      {!f.giftedToday && giftable.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {giftable.map((i) => (
            <button
              key={i.itemId}
              className={`rounded px-2 py-1 text-[11px] font-semibold ring-1 transition ${
                loved.includes(i.itemId)
                  ? 'bg-[#d99a3d] text-white ring-[#b57e2c] hover:bg-[#c98c33]'
                  : 'bg-[#e6d2a6] text-[#4a2c14] ring-[#c9b287] hover:bg-[#dcc694]'
              }`}
              title={loved.includes(i.itemId) ? 'Paborito niya ito! (+8)' : 'Pwede nang regalo'}
              onClick={() => actions.run((s) => s.giveGift(npcId, i.itemId, poiId))}
            >
              {loved.includes(i.itemId) ? '💛 ' : '🎁 '}{i.name} ×{i.qty}
            </button>
          ))}
        </div>
      )}
      {f.giftedToday && (
        <p className="text-[11px] italic text-[#8a6a45]">Balik bukas para sa susunod na regalo — o kamustahin mo muna.</p>
      )}
    </section>
  );
}
