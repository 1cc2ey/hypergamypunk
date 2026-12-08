import { Crosshair, Settings, ShieldAlert, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  bestWave: number;
  muted: boolean;
  onDeploy: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
}

export function TitleScreen({
  bestWave,
  muted,
  onDeploy,
  onToggleMute,
  onOpenSettings,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none bg-gradient-to-b from-[#070b10]/72 via-[#070b10]/18 to-[#070b10]/88 p-6 sm:p-10">
      {/* Top bar */}
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold tracking-[0.26em] uppercase">
            <ShieldAlert className="w-4 h-4" />
            <span>SUB-LEVEL 09 // CONTAINMENT BREACH</span>
          </div>
          <div className="text-[11px] text-slate-400 tracking-[0.18em] uppercase font-mono-num">
            HYPERGAMY RESEARCH DIVISION · BEST WAVE {String(bestWave).padStart(2, '0')}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="pointer-events-auto chamfer-sm flex items-center gap-2 bg-[#0b1118]/90 border border-[#1e2d3d] hover:border-cyan-400 px-3 py-2 text-xs text-slate-200 tracking-[0.16em] cursor-pointer"
          >
            <Settings className="w-4 h-4 text-cyan-400" />
            <span>SETTINGS</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="pointer-events-auto chamfer-sm flex items-center gap-2 bg-[#0b1118]/90 border border-[#1e2d3d] hover:border-cyan-400 px-3 py-2 text-xs text-slate-200 tracking-[0.16em] cursor-pointer"
          >
            {muted ? (
              <>
                <VolumeX className="w-4 h-4 text-slate-400" />
                <span>MUTED</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-cyan-400" />
                <span>AUDIO ON</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bottom anchored title & primary deploy CTA so center live 3D monoliths stay visible */}
      <div className="flex flex-col gap-5 max-w-2xl">
        <div>
          <div className="text-[11px] tracking-[0.28em] text-cyan-400 font-semibold uppercase mb-1">
            SECTOR 09 // TACTICAL FPS · 12 WEAPONS · 36 CYBERWARE IMPLANTS
          </div>
          <h1 className="font-display font-extrabold text-5xl sm:text-7xl leading-[0.9] tracking-[0.06em] text-slate-100 uppercase">
            HYPERGAMY <span className="text-cyan-400">BREACH</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-3 max-w-xl leading-relaxed">
            Our correlation charts achieved kinetic autonomy. Defend the central Research
            Containment Core across escalating waves, unlock 4 sealed facility wings, and wire
            36 interlocking cyberware implants into your rig.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onDeploy}
            className="pointer-events-auto chamfer-md flex items-center gap-3 bg-cyan-400 hover:bg-cyan-300 text-[#070b10] font-display font-extrabold text-2xl sm:text-3xl tracking-[0.16em] px-8 py-3 cursor-pointer"
          >
            <Crosshair className="w-6 h-6" />
            <span>DEPLOY TO SECTOR 09</span>
          </button>

          <div className="text-[11px] text-slate-400 font-mono-num tracking-[0.14em] uppercase">
            START BUDGET: <span className="text-amber-400 font-semibold">320 CR</span> · PRESS [B] ARMORY / [TAB] CHROME
          </div>
        </div>

        {/* Clean single-line desktop control strip */}
        <div className="border-t border-[#1e2d3d]/80 pt-3 text-[11px] text-slate-400 tracking-[0.1em] font-mono-num">
          WASD Move · Shift Sprint · C Crouch/Slam · Space Jump · LMB Fire/Slash · RMB ADS/Parry ·
          R Reload · Q OS · F Aux · V Dash · E Doors/Bench · B Armory · Tab Chrome · Esc Pause
        </div>
      </div>
    </div>
  );
}
