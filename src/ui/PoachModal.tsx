import { actions, useGameStore } from '../state/store';
import { formatPesoShort, toCentavos } from '../types/money';

const WORKDAYS_PER_MONTH = 22;

// §12.2 step 11: "Become eligible for promotion or poaching."
export function PoachModal(): JSX.Element | null {
  useGameStore((s) => s.frame); // re-render with the sim tick
  const state = useGameStore.getState();
  const offer = state.sim.getPoachOffer();
  if (!offer) return null;
  const job = state.data.jobs.find((j) => j.id === offer.jobId);
  if (!job) return null;

  const currentPerDay =
    job.payCentavosPerDay ?? Math.ceil((job.payCentavosPerMonth ?? 0) / WORKDAYS_PER_MONTH);
  const offeredPerDay = Math.ceil((currentPerDay * offer.multiplierBps) / 10000);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-label="Job offer from a competitor"
    >
      <div className="w-full max-w-sm rounded-xl border border-fuchsia-400/30 bg-[#1a1624] p-5 shadow-2xl">
        <p className="text-xs uppercase tracking-[0.2em] text-fuchsia-300/80">Sa kabilang gusali…</p>
        <h2 className="mt-1 text-lg font-bold text-fuchsia-200">An offer on the table</h2>
        <p className="mt-3 text-sm text-[#4a2c14]">
          A competitor wants <span className="font-semibold text-[#4a2c14]">{job.title}</span> — same
          work, <span className="font-semibold text-emerald-300">+15% pay</span>. Orientation
          waived; they already know what you can do.
        </p>

        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-[#6b4226]">You earn now</dt>
            <dd>≈ {formatPesoShort(toCentavos(currentPerDay))}/day</dd>
          </div>
          <div className="flex justify-between font-semibold">
            <dt className="text-[#6b4226]">They offer</dt>
            <dd className="text-emerald-300">≈ {formatPesoShort(toCentavos(offeredPerDay))}/day</dd>
          </div>
        </dl>

        <p className="mt-3 text-[11px] text-[#8a6a45]">
          Offer expires at the start of Day {offer.expiresDay}.
        </p>

        <div className="mt-4 flex gap-2">
          <button
            className="flex-1 rounded-lg bg-fuchsia-400 px-4 py-2.5 font-bold text-black hover:bg-fuchsia-300"
            onClick={() => actions.acceptPoach()}
          >
            Take it
          </button>
          <button
            className="flex-1 rounded-lg bg-[#e6d2a6] px-4 py-2.5 font-semibold text-[#4a2c14] hover:bg-[#dcc694]"
            onClick={() => actions.declinePoach()}
          >
            Stay loyal
          </button>
        </div>
      </div>
    </div>
  );
}
