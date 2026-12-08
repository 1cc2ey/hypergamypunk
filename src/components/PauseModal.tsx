import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type {
  FpsCapOption,
  GameSettings,
  HudSnapshot,
  QualityPreset,
} from '../game/types';

interface PauseModalProps {
  snap: HudSnapshot;
  titleSettingsMode?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
}

const FPS_OPTIONS: { value: FpsCapOption; label: string }[] = [
  { value: 60, label: '60 FPS' },
  { value: 120, label: '120 FPS' },
  { value: 0, label: 'MAX' },
];

const QUALITY_OPTIONS: { value: QualityPreset; label: string }[] = [
  { value: 'LOW', label: 'LOW' },
  { value: 'MEDIUM', label: 'MEDIUM' },
  { value: 'HIGH', label: 'HIGH' },
];

export function PauseModal({
  snap,
  titleSettingsMode = false,
  onResume,
  onRestart,
  onUpdateSettings,
}: PauseModalProps) {
  const isGameOver = !titleSettingsMode && snap.phase === 'GAME_OVER';
  const accuracy =
    snap.stats.shotsFired > 0
      ? Math.round((snap.stats.shotsHit / snap.stats.shotsFired) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05080d]/92 p-4">
      <div className="chamfer-md w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#0b1118] border border-[#1e2d3d] p-6 sm:p-7 flex flex-col gap-5">
        <div className="border-b border-[#1e2d3d] pb-3.5">
          <div
            className={`text-[10px] tracking-[0.26em] uppercase font-semibold ${
              isGameOver ? 'text-red-400' : 'text-cyan-400'
            }`}
          >
            {isGameOver
              ? snap.stats.causeOfLoss === 'CORE'
                ? 'CONTAINMENT CORE BREACHED'
                : 'OPERATOR INCAPACITATED'
              : titleSettingsMode
                ? 'SECTOR 09 // DISPLAY & CONTROLS'
                : 'SECTOR 09 // SIMULATION PAUSED'}
          </div>
          <h2 className="font-display font-extrabold text-4xl tracking-[0.14em] text-slate-100 mt-1">
            {isGameOver ? 'INCIDENT DEBRIEF' : titleSettingsMode ? 'SETTINGS' : 'PAUSED'}
          </h2>
          {isGameOver && (
            <p className="text-xs text-slate-400 mt-1.5">
              {snap.stats.causeOfLoss === 'CORE'
                ? 'The Hypergamies synchronized with the Research Containment Core.'
                : 'You were overwhelmed during the Hypergamy breach.'}
            </p>
          )}
        </div>

        {isGameOver ? (
          <div className="grid grid-cols-2 gap-3 font-mono-num">
            <div className="bg-[#080d13] border border-[#1e2d3d] p-3">
              <div className="text-[10px] tracking-[0.18em] text-slate-400">WAVE REACHED</div>
              <div className="font-display font-bold text-3xl text-cyan-400">
                {String(snap.wave).padStart(2, '0')}
              </div>
            </div>
            <div className="bg-[#080d13] border border-[#1e2d3d] p-3">
              <div className="text-[10px] tracking-[0.18em] text-slate-400">BEST WAVE</div>
              <div className="font-display font-bold text-3xl text-amber-400">
                {String(snap.bestWave).padStart(2, '0')}
              </div>
            </div>
            <div className="bg-[#080d13] border border-[#1e2d3d] p-3">
              <div className="text-[10px] tracking-[0.18em] text-slate-400">NEUTRALIZED</div>
              <div className="font-display font-bold text-2xl text-slate-100">
                {snap.stats.kills}
              </div>
            </div>
            <div className="bg-[#080d13] border border-[#1e2d3d] p-3">
              <div className="text-[10px] tracking-[0.18em] text-slate-400">HEADER CRITS</div>
              <div className="font-display font-bold text-2xl text-amber-300">
                {snap.stats.crits}
              </div>
            </div>
            <div className="col-span-2 bg-[#080d13] border border-[#1e2d3d] px-3 py-2 flex items-center justify-between text-xs">
              <span className="text-slate-400 tracking-[0.16em]">ACCURACY</span>
              <span className="font-bold text-slate-100">{accuracy}%</span>
            </div>
            {snap.stats.deflects > 0 && (
              <div className="col-span-2 bg-[#080d13] border border-cyan-500/40 px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-cyan-400 tracking-[0.16em]">BOLTS DEFLECTED</span>
                <span className="font-bold text-cyan-300">{snap.stats.deflects}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {/* Framerate Limit (60 / 120 / MAX) */}
            <div className="flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="tracking-[0.16em]">FRAMERATE CAP</span>
                <span className="font-mono-num text-cyan-400">
                  {snap.settings.fpsCap === 0 ? 'UNLIMITED' : `${snap.settings.fpsCap} FPS`}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {FPS_OPTIONS.map((opt) => {
                  const active = snap.settings.fpsCap === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ fpsCap: opt.value })}
                      className={`py-1.5 text-[11px] font-mono-num font-bold tracking-[0.12em] border cursor-pointer ${
                        active
                          ? 'bg-cyan-400 text-[#070b10] border-cyan-300'
                          : 'bg-[#080d13] text-slate-300 border-[#1e2d3d] hover:border-cyan-400/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Graphics Quality Preset */}
            <div className="flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="tracking-[0.16em]">OPTIMIZATION PRESET</span>
                <span className="font-mono-num text-cyan-400">
                  {snap.settings.qualityPreset}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {QUALITY_OPTIONS.map((opt) => {
                  const active = snap.settings.qualityPreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ qualityPreset: opt.value })}
                      className={`py-1.5 text-[11px] font-mono-num font-bold tracking-[0.12em] border cursor-pointer ${
                        active
                          ? 'bg-cyan-400 text-[#070b10] border-cyan-300'
                          : 'bg-[#080d13] text-slate-300 border-[#1e2d3d] hover:border-cyan-400/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Resolution Scale */}
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="tracking-[0.16em]">RENDER SCALE</span>
                <span className="font-mono-num text-cyan-400">
                  {Math.round(snap.settings.resolutionScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.0}
                step={0.05}
                value={snap.settings.resolutionScale}
                onChange={(e) =>
                  onUpdateSettings({ resolutionScale: parseFloat(e.target.value) })
                }
                className="accent-cyan-400 cursor-pointer"
              />
            </label>

            {/* Shadows & Particles Toggles */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ shadows: !snap.settings.shadows })}
                className="flex items-center justify-between border border-[#1e2d3d] bg-[#080d13] px-3 py-2 text-[11px] text-slate-200 hover:border-cyan-400 cursor-pointer"
              >
                <span className="tracking-[0.12em]">SHADOWS</span>
                <span className="font-mono-num text-cyan-400 font-semibold">
                  {snap.settings.shadows ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ reducedParticles: !snap.settings.reducedParticles })
                }
                className="flex items-center justify-between border border-[#1e2d3d] bg-[#080d13] px-3 py-2 text-[11px] text-slate-200 hover:border-cyan-400 cursor-pointer"
              >
                <span className="tracking-[0.12em]">PARTICLES</span>
                <span className="font-mono-num text-cyan-400 font-semibold">
                  {snap.settings.reducedParticles ? 'LOW' : 'FULL'}
                </span>
              </button>
            </div>

            <div className="h-px bg-[#1e2d3d] my-0.5" />

            {/* Controls & Audio */}
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="tracking-[0.16em]">MOUSE SENSITIVITY</span>
                <span className="font-mono-num text-cyan-400">
                  {snap.settings.sensitivity.toFixed(2)}×
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.4}
                step={0.05}
                value={snap.settings.sensitivity}
                onChange={(e) =>
                  onUpdateSettings({ sensitivity: parseFloat(e.target.value) })
                }
                className="accent-cyan-400 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="tracking-[0.16em]">FIELD OF VIEW</span>
                <span className="font-mono-num text-cyan-400">{snap.settings.fov}°</span>
              </div>
              <input
                type="range"
                min={62}
                max={98}
                step={1}
                value={snap.settings.fov}
                onChange={(e) =>
                  onUpdateSettings({ fov: parseInt(e.target.value, 10) })
                }
                className="accent-cyan-400 cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() => onUpdateSettings({ muted: !snap.settings.muted })}
              className="flex items-center justify-between border border-[#1e2d3d] bg-[#080d13] px-3.5 py-2 text-xs text-slate-200 hover:border-cyan-400 cursor-pointer"
            >
              <span className="tracking-[0.16em]">MASTER AUDIO</span>
              <span className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                {snap.settings.muted ? (
                  <>
                    <VolumeX className="w-4 h-4 text-slate-400" /> MUTED
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" /> ACTIVE
                  </>
                )}
              </span>
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {!isGameOver && (
            <button
              type="button"
              onClick={onResume}
              className="chamfer-sm w-full bg-cyan-400 hover:bg-cyan-300 text-[#070b10] font-display font-extrabold text-2xl tracking-[0.16em] py-2.5 cursor-pointer"
            >
              {titleSettingsMode ? 'DONE' : 'RESUME'}
            </button>
          )}
          {!titleSettingsMode && (
            <button
              type="button"
              onClick={onRestart}
              className={`chamfer-sm w-full flex items-center justify-center gap-2 font-display font-extrabold text-xl tracking-[0.16em] py-2.5 cursor-pointer ${
                isGameOver
                  ? 'bg-cyan-400 hover:bg-cyan-300 text-[#070b10]'
                  : 'bg-[#121c27] hover:bg-[#192838] text-slate-200 border border-[#1e2d3d]'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isGameOver ? 'REDEPLOY' : 'RESTART RUN'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
