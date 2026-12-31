import { useEffect } from 'react';
import { GameCanvas } from '../ui/GameCanvas';
import { TopBar } from '../ui/TopBar';
import { InventoryPanel } from '../ui/InventoryPanel';
import { LedgerPanel } from '../ui/LedgerPanel';
import { SavePanel } from '../ui/SavePanel';
import { LifeGoalPanel } from '../ui/LifeGoalPanel';
import { PayStubPanel } from '../ui/PayStubPanel';
import { InteractionModal } from '../ui/InteractionModal';
import { Toast } from '../ui/Toast';
import { DaySummaryModal } from '../ui/DaySummaryModal';
import { PhoneModal } from '../ui/PhoneModal';
import { IntroModal } from '../ui/IntroModal';
import { ObjectiveBanner } from '../ui/ObjectiveBanner';
import { SettingsModal } from '../ui/SettingsModal';
import { HelpModal } from '../ui/HelpModal';
import { TouchControls } from '../ui/TouchControls';
import { InteriorOverlay } from '../ui/InteriorOverlay';
import { ChallengeBanner } from '../ui/ChallengeBanner';
import { BilliardsGame } from '../ui/BilliardsGame';
import { SwimGame } from '../ui/SwimGame';
import { DartsGame } from '../ui/DartsGame';
import { HoopsGame } from '../ui/HoopsGame';
import { VolleyballGame } from '../ui/VolleyballGame';
import { BaseballGame } from '../ui/BaseballGame';
import { TennisGame } from '../ui/TennisGame';
import { BowlingGame } from '../ui/BowlingGame';
import { BadmintonGame } from '../ui/BadmintonGame';
import { BoxingGame } from '../ui/BoxingGame';
import { FishingGame } from '../ui/FishingGame';
import { PoachModal } from '../ui/PoachModal';
import { audio } from '../core/audio/audioEngine';
import { TitleScreen } from '../ui/TitleScreen';
import { CreationScreen } from '../ui/CreationScreen';
import { FRAME_MS, actions, useGameStore } from '../state/store';

export function App(): JSX.Element {
  const sound = useGameStore((s) => s.settings.sound);
  const phase = useGameStore((s) => s.phase);

  // §16.3: WebAudio unlocks on the first user gesture (autoplay policy).
  useEffect(() => {
    const unlock = (): void => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    audio.setEnabled(sound);
  }, [sound]);

  // The sim tick only runs during play.
  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(actions.tickFrame, FRAME_MS);
    // §25.4: pause the clock while the tab is hidden.
    const onVisibility = (): void => {
      if (document.hidden) actions.pauseForHidden();
      else actions.resumeFromHidden();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [phase]);

  if (phase === 'title') return <TitleScreen />;
  if (phase === 'creation') return <CreationScreen />;
  return <GameLayout />;
}

function MinigameHost(): JSX.Element | null {
  const minigame = useGameStore((s) => s.minigame);
  if (minigame === 'billiards') return <BilliardsGame />;
  if (minigame === 'swim') return <SwimGame />;
  if (minigame === 'darts') return <DartsGame />;
  if (minigame === 'hoops') return <HoopsGame />;
  if (minigame === 'volley') return <VolleyballGame />;
  if (minigame === 'baseball') return <BaseballGame />;
  if (minigame === 'tennis') return <TennisGame />;
  if (minigame === 'bowling') return <BowlingGame />;
  if (minigame === 'badminton') return <BadmintonGame />;
  if (minigame === 'boxing') return <BoxingGame />;
  if (minigame === 'fishing') return <FishingGame />;
  return null;
}

function GameLayout(): JSX.Element {
  // Subscribing to frame forces a re-render after every simulation tick.
  useGameStore((s) => s.frame);
  const textScale = useGameStore((s) => s.settings.textScale);

  // §17.4: Esc closes the top window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') actions.escapeTopModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className={`flex min-h-screen flex-col gap-3 bg-[#10231b] p-3 text-white sm:gap-4 sm:p-4 ${textScale === 'large' ? 'text-lg' : ''}`}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">DISKARTE</h1>
          <p className="text-xs text-white/60">
            Buhay at Hanapbuhay — M1 prototype · <span className="text-white/80">{useGameStore((s) => s.playerName)}</span>
          </p>
        </div>
        <TopBar />
      </header>
      <ObjectiveBanner />
      <ChallengeBanner />
      <main className="flex flex-1 flex-col gap-4 lg:flex-row">
        <div className="min-w-0 flex-1">
          <GameCanvas />
        </div>
        <aside className="flex w-full flex-col gap-4 lg:w-72">
          <LifeGoalPanel />
          <InventoryPanel />
          <PayStubPanel />
          <LedgerPanel ledger={useGameStore((s) => s.ledger)} />
          <SavePanel />
        </aside>
      </main>
      <InteractionModal />
      <InteriorOverlay />
      <MinigameHost />
      <DaySummaryModal />
      <PoachModal />
      <TouchControls />
      <PhoneModal />
      <SettingsModal />
      <HelpModal />
      <IntroModal />
      <Toast />
    </div>
  );
}
