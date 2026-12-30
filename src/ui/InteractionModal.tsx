import { actions, useGameStore } from '../state/store';
import { catalogForPoi } from '../core/economy/shop';
import { EDUCATION_LABELS } from '../core/career/career';
import { formatPesoShort, toCentavos } from '../types/money';

const KIND_CHIP: Record<string, string> = {
  home: 'bg-emerald-500/20 text-emerald-200',
  shop: 'bg-amber-500/20 text-amber-200',
  documents: 'bg-sky-500/20 text-sky-200',
  job_board: 'bg-pink-500/20 text-pink-200',
  travel: 'bg-white/10 text-white/60',
};

export function InteractionModal(): JSX.Element | null {
  const activePoiId = useGameStore((s) => s.activePoiId);
  const { data, career, documents, priceEngine, sim } = useGameStore.getState();
  if (!activePoiId) return null;
  const poi = data.pois.find((p) => p.id === activePoiId);
  if (!poi) return null;

  const catalog = catalogForPoi(poi, data.items);
  const docsHere = data.documents.filter((d) => d.sourcePoiId === poi.id);
  const currentJob = sim.currentJobData();
  const canWorkHere = currentJob !== null && currentJob.locationId === poi.id;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={() => actions.closePoi()}
      role="dialog"
      aria-label={poi.name}
    >
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/10 bg-[#16241d] p-4 shadow-2xl"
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
            <p className="mt-0.5 text-xs text-white/60">{poi.description}</p>
          </div>
          <button
            className="rounded px-2 py-1 text-white/60 hover:bg-white/10 hover:text-white"
            onClick={() => actions.closePoi()}
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        {canWorkHere && currentJob && (
          <Section title={`Your job — ${currentJob.title}`}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-white/70">
                Shift {currentJob.hoursPerDay}h · 7:00 AM–6:00 PM · {formatPesoShort(toCentavos(currentJob.payCentavosPerDay ?? Math.round((currentJob.payCentavosPerMonth ?? 0) / 22)))}/day
              </span>
              <ActionButton label="Work shift" onClick={() => actions.run((s) => s.workShift(poi.id))} />
            </div>
          </Section>
        )}

        {poi.kind === 'job_board' && <JobBoard />}

        {catalog.length > 0 && (
          <Section title="For sale">
            <ul className="space-y-1.5">
              {catalog.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {item.name}
                    <span className="ml-2 text-xs text-white/50">
                      {formatPesoShort(priceEngine.priceOf(item.id))}
                    </span>
                  </span>
                  <ActionButton
                    label="Buy"
                    onClick={() => actions.run((s) => s.buyItem(item.id, poi.id))}
                  />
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
                      <span className="ml-2 text-xs text-white/50">
                        {formatPesoShort(toCentavos(doc.costCentavos))} · ~{doc.durationMinutes} min
                        {doc.waitDays > 0 ? ` · ready in ${doc.waitDays} day${doc.waitDays > 1 ? 's' : ''}` : ''}
                      </span>
                    </span>
                    {owned ? (
                      <span className="text-xs font-semibold text-emerald-300">✓ Owned</span>
                    ) : pending ? (
                      <span className="text-xs text-amber-200">Arrives Day {pending.readyDay}</span>
                    ) : (
                      <ActionButton label="Get" onClick={() => actions.run((s) => s.acquireDocument(doc.id))} />
                    )}
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {poi.kind === 'home' && (
          <Section title="Rest">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-white/70">Sleep until 6:00 AM. Restores energy, bills get settled at midnight.</span>
              <ActionButton label="Sleep" onClick={() => actions.run((s) => s.sleep())} />
            </div>
          </Section>
        )}

        {poi.kind === 'travel' && (
          <p className="rounded bg-white/5 p-3 text-xs text-white/50">
            Travel to other barangays arrives in a later milestone.
          </p>
        )}

        {catalog.length === 0 && docsHere.length === 0 && poi.kind !== 'job_board' && poi.kind !== 'home' && poi.kind !== 'travel' && (
          <p className="rounded bg-white/5 p-3 text-xs text-white/50">Nothing to do here yet.</p>
        )}

        <p className="mt-3 text-[10px] text-white/30">
          Press E or click outside to close · {career.currentJob() ? 'employed' : 'unemployed'} · documents owned: {documents.ownedList().length}
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <section className="mb-3 rounded-lg bg-white/5 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/60">{title}</h3>
      {children}
    </section>
  );
}

function ActionButton({ label, onClick }: { label: string; onClick: () => void }): JSX.Element {
  return (
    <button
      className="rounded bg-amber-400 px-3 py-1 text-xs font-semibold text-black hover:bg-amber-300 active:bg-amber-500"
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
            <li key={job.id} className="rounded border border-white/10 bg-black/20 p-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold">{job.title}</span>
                <span className="text-xs text-emerald-300">{pay}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-white/50">
                {employer?.name ?? job.employerId} · {job.hoursPerDay}h/day · {job.payFrequency.replace('_', '-')}
              </p>
              <p className="mt-1 text-[11px] text-white/60">
                Needs: {EDUCATION_LABELS[job.requires.educationTier] ?? `Tier ${job.requires.educationTier}`}
                <span className={eduOk ? 'text-emerald-300' : 'text-rose-300'}> {eduOk ? '✓' : '✗'} </span>
                {' · '}
                {job.requires.documents.map((docId) => {
                  const name = data.documents.find((d) => d.id === docId)?.name ?? docId;
                  const has = documents.isOwned(docId);
                  return (
                    <span key={docId} className={has ? 'text-emerald-300' : 'text-rose-300'}>
                      {name} {has ? '✓' : '✗'}{' '}
                    </span>
                  );
                })}
              </p>
              {outcome && (
                <p
                  className={`mt-2 rounded p-2 text-[11px] ${
                    outcome.accepted ? 'bg-emerald-500/15 text-emerald-200' : 'bg-rose-500/15 text-rose-200'
                  }`}
                >
                  <strong>{outcome.accepted ? 'Hired!' : 'Not hired.'}</strong> {outcome.reason}
                  <span className="block text-white/50">{outcome.breakdown}</span>
                </p>
              )}
              <div className="mt-2">
                {isCurrentJob ? (
                  <span className="text-xs font-semibold text-emerald-300">You work here</span>
                ) : (
                  <ActionButton label="Apply" onClick={() => actions.applyToJob(job.id)} />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
