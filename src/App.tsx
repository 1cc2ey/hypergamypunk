import { useEffect, useRef, useState } from 'react';
import { HypergamyGameEngine } from './game/engine';
import type { HudSnapshot } from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { CombatHud } from './components/CombatHud';
import { ArmoryModal } from './components/ArmoryModal';
import { PauseModal } from './components/PauseModal';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HypergamyGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [showTitleSettings, setShowTitleSettings] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new HypergamyGameEngine(el, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const engine = engineRef.current;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070b10]">
      <div ref={containerRef} className="w-full h-full" />

      {snap && engine && snap.phase === 'TITLE' && (
        <TitleScreen
          bestWave={snap.bestWave}
          muted={snap.settings.muted}
          onDeploy={() => {
            setShowTitleSettings(false);
            engine.deploy();
          }}
          onToggleMute={() => engine.toggleMute()}
          onOpenSettings={() => setShowTitleSettings(true)}
        />
      )}

      {snap && engine && snap.phase === 'TITLE' && showTitleSettings && (
        <PauseModal
          snap={snap}
          titleSettingsMode
          onResume={() => setShowTitleSettings(false)}
          onRestart={() => {}}
          onUpdateSettings={(partial) => engine.updateSettings(partial)}
        />
      )}

      {snap && engine && (snap.phase === 'PLAYING' || snap.phase === 'INTERMISSION') && (
        <CombatHud
          snap={snap}
          onRequestLock={() => engine.requestPointerLock()}
          onOpenArmory={() => engine.openWorkbench('ARMORY')}
          onOpenChrome={() => engine.openWorkbench('CHROME')}
          onStartNextWave={() => engine.startNextWave()}
        />
      )}

      {snap && engine && snap.phase === 'ARMORY' && (
        <ArmoryModal
          snap={snap}
          onSetTab={(tab) => engine.setWorkbenchTab(tab)}
          onBuyOrSelectWeapon={(id) => engine.buyOrSelectWeapon(id)}
          onBuyOrEquipAttachment={(wid, aid) => engine.buyOrEquipAttachment(wid, aid)}
          onBuyOrEquipBladeMod={(wid, mid) => engine.buyOrEquipBladeMod(wid, mid)}
          onBuyOrEquipChrome={(cid) => engine.buyOrEquipChrome(cid)}
          onUnequipChromeSlot={(slot) => engine.unequipChromeSlot(slot)}
          onRepairCore={() => engine.repairCore()}
          onRefillAllAmmo={() => engine.refillAllAmmo()}
          onHealPlayer={() => engine.healPlayer()}
          onResume={() => engine.resume()}
          onStartNextWave={() => engine.startNextWave()}
        />
      )}

      {snap && engine && (snap.phase === 'PAUSED' || snap.phase === 'GAME_OVER') && (
        <PauseModal
          snap={snap}
          onResume={() => engine.resume()}
          onRestart={() => engine.restart()}
          onUpdateSettings={(partial) => engine.updateSettings(partial)}
        />
      )}
    </div>
  );
}

export default App;
