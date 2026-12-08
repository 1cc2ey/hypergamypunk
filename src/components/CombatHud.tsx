import { AlertTriangle, Cpu, Shield, Sword, Wrench, Zap } from 'lucide-react';
import type { HudSnapshot, OsActiveKind, AuxActiveKind } from '../game/types';
import { WEAPON_ORDER, WEAPON_SPECS, BLADE_EDGE_MODS } from '../game/weaponsData';
import { SYNERGY_INFO } from '../game/chromeData';

interface CombatHudProps {
  snap: HudSnapshot;
  onRequestLock: () => void;
  onOpenArmory: () => void;
  onOpenChrome: () => void;
  onStartNextWave: () => void;
}

const OS_LABEL: Record<OsActiveKind, string> = {
  NONE: 'NO OS',
  CHRONO_MK2: 'CHRONO MK.II',
  TACHYON: 'TACHYON',
  FURY: 'ADRENAL FURY',
  EMP: 'SYNAPSE EMP',
};

const AUX_LABEL: Record<AuxActiveKind, string> = {
  NONE: 'NO AUX',
  CLOAK: 'PHASE CLOAK',
  STATIC_NOVA: 'STATIC NOVA',
};

export function CombatHud({
  snap,
  onRequestLock,
  onOpenArmory,
  onOpenChrome,
  onStartNextWave,
}: CombatHudProps) {
  const activeSpec = WEAPON_SPECS[snap.activeWeaponId];
  const activeRt = snap.weapons[snap.activeWeaponId];
  const isMelee = Boolean(activeSpec.isMelee);
  const lowAmmo = !isMelee && snap.ammoInMag <= Math.max(1, Math.floor(snap.magSize * 0.25));
  const hpPct = Math.max(0, Math.min(100, (snap.playerHp / Math.max(1, snap.playerMaxHp)) * 100));
  const corePct = Math.max(0, Math.min(100, snap.coreIntegrity));

  const isChronoVisual =
    (snap.osTimeLeft > 0 && (snap.osActive === 'CHRONO_MK2' || snap.osActive === 'TACHYON')) ||
    snap.reflexSlowActive;
  const isTachyonVisual = snap.osTimeLeft > 0 && snap.osActive === 'TACHYON';
  const isFuryVisual = snap.osTimeLeft > 0 && snap.osActive === 'FURY';
  const isCloakVisual = snap.auxTimeLeft > 0 && snap.auxActive === 'CLOAK';

  const gap = Math.round(snap.crosshairSpread);
  const crossColor = snap.aimingAtHeader ? '#f59e0b' : snap.isDeflecting ? '#22d3ee' : '#e2e8f0';

  const hitColor =
    snap.hitMarker.type === 'PARRY'
      ? '#22d3ee'
      : snap.hitMarker.type === 'KILL'
        ? '#ef4444'
        : snap.hitMarker.type === 'CRIT'
          ? '#f59e0b'
          : '#f8fafc';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* ======================================================== */}
      {/* VISUAL ACTIVE CYBERWARE SCREEN-EDGE OVERLAYS (Zero Blur) */}
      {/* ======================================================== */}
      {isChronoVisual && (
        <svg
          className="fixed inset-0 w-full h-full pointer-events-none"
          preserveAspectRatio="none"
          viewBox="0 0 100 100"
        >
          <rect
            x="0.4"
            y="0.6"
            width="99.2"
            height="98.8"
            fill="none"
            stroke={isTachyonVisual ? '#f59e0b' : '#22d3ee'}
            strokeWidth="0.9"
            strokeOpacity="0.65"
          />
          <line x1="0" y1="8" x2="100" y2="8" stroke="#22d3ee" strokeWidth="0.12" strokeOpacity="0.3" />
          <line x1="0" y1="92" x2="100" y2="92" stroke="#22d3ee" strokeWidth="0.12" strokeOpacity="0.3" />
          <path d="M 2 20 L 2 2 L 16 2" fill="none" stroke={isTachyonVisual ? '#fde047' : '#22d3ee'} strokeWidth="0.6" />
          <path d="M 98 20 L 98 2 L 84 2" fill="none" stroke={isTachyonVisual ? '#fde047' : '#22d3ee'} strokeWidth="0.6" />
          <path d="M 2 80 L 2 98 L 16 98" fill="none" stroke={isTachyonVisual ? '#fde047' : '#22d3ee'} strokeWidth="0.6" />
          <path d="M 98 80 L 98 98 L 84 98" fill="none" stroke={isTachyonVisual ? '#fde047' : '#22d3ee'} strokeWidth="0.6" />
        </svg>
      )}

      {isFuryVisual && (
        <div
          className="fixed inset-0 border-4 border-red-500/75"
          style={{ boxShadow: 'inset 0 0 70px rgba(239,68,68,0.34)' }}
        />
      )}

      {isCloakVisual && (
        <div
          className="fixed inset-0 border-2 border-violet-400/70"
          style={{ boxShadow: 'inset 0 0 65px rgba(139,92,246,0.28)' }}
        />
      )}

      {/* Damage red vignette flash */}
      {snap.damageFlash > 0.02 && (
        <div
          className="fixed inset-0"
          style={{
            boxShadow: `inset 0 0 110px rgba(239, 68, 68, ${Math.min(0.85, snap.damageFlash * 0.78)})`,
          }}
        />
      )}

      {/* ======================================================== */}
      {/* THREAT-HIGHLIGHT VISOR 2D PROJECTED ENEMY BRACKETS       */}
      {/* ======================================================== */}
      {snap.visorMarkers.map((m) => (
        <div
          key={m.id}
          className="fixed -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${m.x}%`, top: `${m.y}%` }}
        >
          <div
            className={`w-5 h-5 rotate-45 border ${
              m.isStunned
                ? 'border-sky-400'
                : m.isSurging
                  ? 'border-amber-400'
                  : 'border-cyan-400/80'
            }`}
          />
          <div className="text-[9px] font-mono-num text-center text-cyan-300 mt-1">
            {m.dist}m
          </div>
        </div>
      ))}

      {/* Directional damage arcs */}
      {snap.damageIndicators.map((ind, idx) => (
        <div
          key={idx}
          className="fixed left-1/2 top-1/2 w-48 h-48 -ml-24 -mt-24"
          style={{
            transform: `rotate(${ind.angle}rad)`,
            opacity: ind.alpha,
          }}
        >
          <div className="mx-auto w-14 h-2 bg-red-500 chamfer-sm" />
        </div>
      ))}

      {/* ======================================================== */}
      {/* TOP BAR: WAVE, CORE INTEGRITY, CREDITS & WINGS           */}
      {/* ======================================================== */}
      <div className="fixed top-4 left-4 right-4 flex items-start justify-between gap-4">
        {/* Top-Left: Wave & Threats */}
        <div className="chamfer-sm bg-[#0b1118]/88 border border-[#1e2d3d] px-4 py-2.5 flex items-center gap-4">
          <div>
            <div className="text-[10px] tracking-[0.22em] text-cyan-400 font-semibold">
              WAVE
            </div>
            <div className="font-display font-extrabold text-3xl leading-none text-slate-100 font-mono-num">
              {String(snap.wave).padStart(2, '0')}
            </div>
          </div>
          <div className="h-8 w-px bg-[#1e2d3d]" />
          <div>
            <div className="text-[10px] tracking-[0.2em] text-slate-400">
              {snap.phase === 'INTERMISSION' ? 'NEXT BREACH' : 'HYPERGAMIES'}
            </div>
            <div className="font-mono-num font-bold text-lg text-amber-400 leading-tight">
              {snap.phase === 'INTERMISSION'
                ? `${Math.ceil(snap.intermissionTimer)}s`
                : `${snap.enemiesRemaining} / ${snap.enemiesTotal}`}
            </div>
          </div>
          {snap.worldTimeScale < 0.9 && (
            <>
              <div className="h-8 w-px bg-[#1e2d3d]" />
              <div className="text-[10px] font-mono-num font-bold text-cyan-300 tracking-[0.14em]">
                {snap.worldTimeScale.toFixed(2)}× TIME
              </div>
            </>
          )}
        </div>

        {/* Top-Center: Containment Core Integrity */}
        <div
          className={`chamfer-sm bg-[#0b1118]/88 border px-4 py-2 min-w-[240px] sm:min-w-[300px] ${
            snap.coreUnderAttack ? 'border-red-500' : 'border-[#1e2d3d]'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] tracking-[0.2em] mb-1.5">
            <span className={snap.coreUnderAttack ? 'text-red-400 font-bold' : 'text-slate-300'}>
              {snap.coreUnderAttack ? 'CORE UNDER BREACH!' : 'CONTAINMENT CORE'}
            </span>
            <span className="font-mono-num font-bold text-cyan-400">{corePct}%</span>
          </div>
          <div className="h-2 bg-[#060a0f] border border-[#1e2d3d] overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                corePct > 55 ? 'bg-cyan-400' : corePct > 25 ? 'bg-amber-400' : 'bg-red-500'
              }`}
              style={{ width: `${corePct}%` }}
            />
          </div>
        </div>

        {/* Top-Right: Credits, Neural Cap & Wing Compass */}
        <div className="chamfer-sm bg-[#0b1118]/88 border border-[#1e2d3d] px-4 py-2.5 flex flex-col items-end gap-1">
          <div className="flex items-center gap-3 font-mono-num">
            <div className="text-right">
              <div className="text-[9px] tracking-[0.2em] text-slate-400">
                GRANT CREDITS{snap.creditBonusPct > 0 ? ` (+${snap.creditBonusPct}%)` : ''}
              </div>
              <div className="font-display font-extrabold text-2xl leading-none text-amber-400">
                {snap.credits} <span className="text-xs text-amber-300">CR</span>
              </div>
            </div>
            <div className="h-7 w-px bg-[#1e2d3d]" />
            <div className="text-right">
              <div className="text-[9px] tracking-[0.18em] text-slate-400">CHROME CAP</div>
              <div className="font-bold text-sm text-violet-300">
                {snap.usedCapacity}/{snap.maxCapacity}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-[9px] font-mono-num tracking-[0.14em]">
            {(['north', 'east', 'south', 'west'] as const).map((wid) => {
              const unlocked = snap.wings[wid].unlocked;
              return (
                <span
                  key={wid}
                  className={`px-1.5 py-0.5 border ${
                    unlocked
                      ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-300'
                      : 'border-[#1e2d3d] text-slate-500'
                  }`}
                >
                  {wid[0].toUpperCase()}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Wave Banner & Reload Surge Telegraph */}
      <div className="fixed top-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        {snap.waveBanner && (
          <div className="chamfer-sm bg-[#0b1118]/92 border border-cyan-400/70 px-6 py-2 font-display font-extrabold text-2xl tracking-[0.2em] text-cyan-300 uppercase">
            {snap.waveBanner}
          </div>
        )}
        {snap.reloadSurgeActive && (
          <div className="chamfer-sm bg-amber-950/90 border border-amber-400 px-4 py-1.5 flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-amber-300 uppercase">
            <AlertTriangle className="w-4 h-4" />
            <span>RELOAD SURGE // {snap.reloadSurgeCount} ADVANCING</span>
          </div>
        )}
        {snap.phase === 'INTERMISSION' && (
          <div className="pointer-events-auto flex items-center gap-2.5 mt-1">
            <button
              type="button"
              onClick={onOpenArmory}
              className="chamfer-sm flex items-center gap-1.5 bg-[#0b1118]/92 border border-cyan-400 px-3.5 py-1.5 text-xs font-bold tracking-[0.16em] text-cyan-300 hover:bg-cyan-400 hover:text-[#070b10] cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>[B] ARMORY</span>
            </button>
            <button
              type="button"
              onClick={onOpenChrome}
              className="chamfer-sm flex items-center gap-1.5 bg-[#0b1118]/92 border border-violet-400 px-3.5 py-1.5 text-xs font-bold tracking-[0.16em] text-violet-300 hover:bg-violet-400 hover:text-[#070b10] cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>[TAB] CHROME RIG</span>
            </button>
            <button
              type="button"
              onClick={onStartNextWave}
              className="chamfer-sm bg-amber-400 hover:bg-amber-300 text-[#070b10] px-3.5 py-1.5 text-xs font-extrabold tracking-[0.16em] cursor-pointer"
            >
              [G] LAUNCH WAVE {snap.wave + 1}
            </button>
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* CENTER CROSSHAIR, HITMARKER & [E] INTERACT PROMPT        */}
      {/* ======================================================== */}
      {snap.adsBlend < 0.72 && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {isMelee ? (
            <div className="relative flex items-center justify-center">
              <div
                className="w-8 h-1 rounded-full"
                style={{
                  backgroundColor: crossColor,
                  transform: snap.isDeflecting ? 'scaleX(1.65)' : 'scaleX(1)',
                }}
              />
              {snap.isDeflecting && (
                <div className="absolute -bottom-6 text-[10px] font-mono-num font-bold tracking-[0.2em] text-cyan-300 whitespace-nowrap">
                  PARRY GUARD
                </div>
              )}
            </div>
          ) : (
            <div className="relative w-1 h-1">
              <div
                className="absolute w-1 h-1 rounded-full"
                style={{ backgroundColor: crossColor }}
              />
              <div
                className="absolute left-0 w-[2px] h-2.5 -translate-x-1/2"
                style={{ backgroundColor: crossColor, bottom: `${gap}px` }}
              />
              <div
                className="absolute left-0 w-[2px] h-2.5 -translate-x-1/2"
                style={{ backgroundColor: crossColor, top: `${gap + 4}px` }}
              />
              <div
                className="absolute top-0 h-[2px] w-2.5 -translate-y-1/2"
                style={{ backgroundColor: crossColor, right: `${gap}px` }}
              />
              <div
                className="absolute top-0 h-[2px] w-2.5 -translate-y-1/2"
                style={{ backgroundColor: crossColor, left: `${gap + 4}px` }}
              />
              {snap.aimingAtHeader && (
                <div className="absolute left-1/2 -translate-x-1/2 -top-10 text-[9px] font-mono-num font-bold tracking-[0.2em] text-amber-400 whitespace-nowrap">
                  CRIT LOCK
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Hitmarker X */}
      {snap.hitMarker.alpha > 0.04 && (
        <svg
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8"
          viewBox="0 0 32 32"
          style={{ opacity: snap.hitMarker.alpha }}
        >
          <line x1="6" y1="6" x2="12" y2="12" stroke={hitColor} strokeWidth="2.4" />
          <line x1="26" y1="6" x2="20" y2="12" stroke={hitColor} strokeWidth="2.4" />
          <line x1="6" y1="26" x2="12" y2="20" stroke={hitColor} strokeWidth="2.4" />
          <line x1="26" y1="26" x2="20" y2="20" stroke={hitColor} strokeWidth="2.4" />
        </svg>
      )}

      {/* Reload progress bar under crosshair */}
      {snap.reloadPhase !== 'IDLE' && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 w-36 flex flex-col items-center gap-1">
          <div className="text-[10px] font-mono-num tracking-[0.2em] text-amber-300 font-semibold">
            {snap.reloadPhase.replace('_', ' ')}
          </div>
          <div className="w-full h-1.5 bg-[#090f17] border border-[#1e2d3d]">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${Math.round(snap.reloadProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Center [E] Wing Door / Crate / Ripper Bench Interact Prompt */}
      {snap.interactPrompt && (
        <div className="fixed left-1/2 top-[64%] -translate-x-1/2 chamfer-sm bg-[#0b1118]/94 border border-cyan-400/80 px-4 py-2.5 flex items-center gap-3">
          <div className="w-7 h-7 flex items-center justify-center bg-cyan-400 text-[#070b10] font-display font-extrabold text-lg">
            E
          </div>
          <div>
            <div className="text-xs font-bold tracking-[0.16em] text-slate-100 flex items-center gap-2">
              <span>{snap.interactPrompt.label}</span>
              {typeof snap.interactPrompt.cost === 'number' && (
                <span
                  className={`font-mono-num ${
                    snap.interactPrompt.canAfford ? 'text-amber-400' : 'text-red-400'
                  }`}
                >
                  {snap.interactPrompt.cost} CR
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400">{snap.interactPrompt.sublabel}</div>
          </div>
        </div>
      )}

      {/* Killfeed / Ability Callout */}
      {snap.killFeedText && (
        <div className="fixed left-1/2 bottom-28 -translate-x-1/2 text-xs font-mono-num font-bold tracking-[0.16em] text-cyan-300 bg-[#0b1118]/85 border border-[#1e2d3d] px-3.5 py-1 uppercase whitespace-nowrap">
          {snap.killFeedText}
        </div>
      )}

      {/* Pointer lock click-to-aim reminder */}
      {!snap.pointerLocked && (snap.phase === 'PLAYING' || snap.phase === 'INTERMISSION') && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <button
            type="button"
            onClick={onRequestLock}
            className="pointer-events-auto chamfer-md bg-[#0b1118]/95 border border-cyan-400 px-6 py-3 text-sm font-display font-bold tracking-[0.22em] text-cyan-300 hover:bg-cyan-400 hover:text-[#070b10] cursor-pointer"
          >
            CLICK TO LOCK AIM
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* BOTTOM-LEFT: HEALTH, ABILITY BAR [Q] [F] [V] & SYNERGIES */}
      {/* ======================================================== */}
      <div className="fixed bottom-4 left-4 flex flex-col gap-2">
        {/* Active Synergies */}
        {snap.synergies.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {snap.synergies.map((s) => (
              <div
                key={s.tag}
                className="bg-[#0b1118]/90 border px-2 py-0.5 text-[10px] font-mono-num font-bold tracking-[0.14em]"
                style={{
                  borderColor: SYNERGY_INFO[s.tag].color,
                  color: SYNERGY_INFO[s.tag].color,
                }}
              >
                {s.label} {s.count}PC
              </div>
            ))}
          </div>
        )}

        {/* Active Cyberware Ability Slots */}
        <div className="flex items-center gap-2">
          {/* [Q] Operating System */}
          <AbilitySlot
            keyLabel="Q"
            name={OS_LABEL[snap.osActive]}
            equipped={snap.osActive !== 'NONE'}
            activeTime={snap.osTimeLeft}
            maxActive={snap.osMaxDuration}
            cdLeft={snap.osCooldownLeft}
            maxCd={snap.osMaxCooldown}
            accent={
              snap.osActive === 'FURY'
                ? 'red'
                : snap.osActive === 'TACHYON'
                  ? 'amber'
                  : 'cyan'
            }
          />
          {/* [F] Aux Skin Active */}
          <AbilitySlot
            keyLabel="F"
            name={AUX_LABEL[snap.auxActive]}
            equipped={snap.auxActive !== 'NONE'}
            activeTime={snap.auxTimeLeft}
            maxActive={snap.auxMaxDuration}
            cdLeft={snap.auxCooldownLeft}
            maxCd={snap.auxMaxCooldown}
            accent={snap.auxActive === 'CLOAK' ? 'violet' : 'cyan'}
          />
          {/* [V] Thruster Dash */}
          {snap.hasDash && (
            <AbilitySlot
              keyLabel="V"
              name="DASH"
              equipped
              activeTime={0}
              maxActive={1}
              cdLeft={snap.dashCooldownLeft}
              maxCd={snap.dashMaxCooldown}
              accent="amber"
            />
          )}
        </div>

        {/* Operator HP Bar */}
        <div className="chamfer-sm bg-[#0b1118]/88 border border-[#1e2d3d] px-4 py-2.5 w-64">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-slate-300">
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span>VITALS</span>
              {snap.secondWindReady && (
                <span className="text-[9px] text-amber-400 font-mono-num ml-1">DEFIB OK</span>
              )}
            </div>
            <div className="font-mono-num font-bold text-sm text-slate-100">
              {snap.playerHp}
              <span className="text-slate-500 text-xs">/{snap.playerMaxHp}</span>
            </div>
          </div>
          <div className="h-2.5 bg-[#060a0f] border border-[#1e2d3d] overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                hpPct > 45 ? 'bg-cyan-400' : hpPct > 24 ? 'bg-amber-400' : 'bg-red-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono-num text-slate-400 mt-1 tracking-[0.14em]">
            <span>{snap.isCrouching ? 'CROUCH' : snap.isSprinting ? 'SPRINT' : 'STAND'}</span>
            {snap.adrenalineStacks > 0 && (
              <span className="text-amber-400 flex items-center gap-0.5">
                <Zap className="w-3 h-3" /> ADREN ×{snap.adrenalineStacks}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* BOTTOM-RIGHT: ACTIVE WEAPON, AMMO & 12-WEAPON HOTBAR     */}
      {/* ======================================================== */}
      <div className="fixed bottom-4 right-4 flex flex-col items-end gap-2">
        {/* Compact 12-weapon hotbar strip */}
        <div className="flex items-center gap-1 bg-[#0b1118]/85 border border-[#1e2d3d] p-1">
          {WEAPON_ORDER.map((id) => {
            const spec = WEAPON_SPECS[id];
            const unlocked = snap.weapons[id].unlocked;
            const active = id === snap.activeWeaponId;
            return (
              <div
                key={id}
                className={`px-1.5 py-0.5 text-[9px] font-mono-num border ${
                  active
                    ? 'bg-cyan-400 text-[#070b10] border-cyan-300 font-bold'
                    : unlocked
                      ? 'bg-[#121c27] text-slate-300 border-[#26384b]'
                      : 'text-slate-600 border-transparent'
                }`}
              >
                {spec.hotkeyLabel}
              </div>
            );
          })}
        </div>

        {/* Active weapon readout */}
        <div className="chamfer-sm bg-[#0b1118]/88 border border-[#1e2d3d] px-4 py-2.5 min-w-[230px]">
          <div className="flex items-center justify-between text-[10px] tracking-[0.18em] text-slate-400">
            <span className="text-cyan-400 font-semibold">{activeSpec.code}</span>
            <span>
              {isMelee
                ? BLADE_EDGE_MODS[activeRt.bladeMod].shortCode
                : activeSpec.fireMode}
            </span>
          </div>
          <div className="flex items-end justify-between gap-4 mt-0.5">
            <div className="text-xs text-slate-300 font-medium truncate max-w-[120px]">
              {activeSpec.name}
            </div>
            {isMelee ? (
              <div className="flex items-center gap-1.5 font-display font-extrabold text-3xl leading-none text-cyan-300">
                <Sword className="w-5 h-5" />
                <span>∞</span>
              </div>
            ) : (
              <div className="font-mono-num leading-none flex items-baseline gap-1">
                <span
                  className={`font-display font-extrabold text-4xl ${
                    lowAmmo ? 'text-amber-400' : 'text-slate-100'
                  }`}
                >
                  {snap.ammoInMag}
                </span>
                <span className="text-sm text-slate-400">/ {snap.ammoReserve}</span>
              </div>
            )}
          </div>
          <div className="text-[9px] font-mono-num text-slate-500 tracking-[0.14em] mt-1 flex justify-between">
            <span>{isMelee ? 'RMB DEFLECT BOLTS' : '[R] RELOAD'}</span>
            <span>[B] ARMORY · [TAB] CHROME</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function AbilitySlot({
  keyLabel,
  name,
  equipped,
  activeTime,
  maxActive,
  cdLeft,
  maxCd,
  accent,
}: {
  keyLabel: string;
  name: string;
  equipped: boolean;
  activeTime: number;
  maxActive: number;
  cdLeft: number;
  maxCd: number;
  accent: 'cyan' | 'amber' | 'red' | 'violet';
}) {
  const isActive = activeTime > 0.05;
  const onCd = !isActive && cdLeft > 0.05;
  const pct = isActive
    ? (activeTime / Math.max(0.1, maxActive)) * 100
    : onCd
      ? (1 - cdLeft / Math.max(0.1, maxCd)) * 100
      : 100;

  const borderCls = !equipped
    ? 'border-[#1a2533] text-slate-600'
    : isActive
      ? accent === 'red'
        ? 'border-red-400 text-red-300'
        : accent === 'amber'
          ? 'border-amber-400 text-amber-300'
          : accent === 'violet'
            ? 'border-violet-400 text-violet-300'
            : 'border-cyan-300 text-cyan-200'
      : onCd
        ? 'border-[#243446] text-slate-400'
        : 'border-cyan-500/60 text-slate-100';

  const barColor =
    accent === 'red'
      ? 'bg-red-500'
      : accent === 'amber'
        ? 'bg-amber-400'
        : accent === 'violet'
          ? 'bg-violet-400'
          : 'bg-cyan-400';

  return (
    <div
      className={`chamfer-sm bg-[#0b1118]/90 border px-2.5 py-1.5 min-w-[82px] relative overflow-hidden ${borderCls}`}
    >
      <div className="flex items-center justify-between text-[10px] font-mono-num font-bold">
        <span className="px-1 bg-[#162230] text-slate-200">{keyLabel}</span>
        <span>
          {!equipped
            ? '---'
            : isActive
              ? `${activeTime.toFixed(1)}s`
              : onCd
                ? `${Math.ceil(cdLeft)}s`
                : 'RDY'}
        </span>
      </div>
      <div className="text-[9px] tracking-[0.1em] mt-0.5 truncate">{name}</div>
      {equipped && (
        <div className="h-1 bg-[#060a0f] mt-1">
          <div
            className={`h-full ${onCd ? 'bg-slate-500' : barColor}`}
            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
          />
        </div>
      )}
    </div>
  );
}
