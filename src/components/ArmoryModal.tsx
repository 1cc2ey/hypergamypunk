import { useState } from 'react';
import {
  Check,
  Cpu,
  Heart,
  Lock,
  Package,
  Play,
  Shield,
  Sparkles,
  Sword,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AttachmentId,
  BladeEdgeModId,
  ChromeSlot,
  HudSnapshot,
  WeaponId,
} from '../game/types';
import {
  ATTACHMENT_SLOTS,
  BLADE_EDGE_MODS,
  WEAPON_ORDER,
  WEAPON_SPECS,
  computeWeaponStats,
  getAttachmentsForSlot,
} from '../game/weaponsData';
import {
  BUILD_BLUEPRINTS,
  CHROME_BY_ID,
  CHROME_SLOTS,
  SYNERGY_INFO,
  getChromeForSlot,
} from '../game/chromeData';

interface ArmoryModalProps {
  snap: HudSnapshot;
  onSetTab: (tab: 'ARMORY' | 'CHROME') => void;
  onBuyOrSelectWeapon: (id: WeaponId) => void;
  onBuyOrEquipAttachment: (weaponId: WeaponId, attachmentId: AttachmentId) => void;
  onBuyOrEquipBladeMod: (weaponId: WeaponId, modId: BladeEdgeModId) => void;
  onBuyOrEquipChrome: (chromeId: string) => void;
  onUnequipChromeSlot: (slot: ChromeSlot) => void;
  onRepairCore: () => void;
  onRefillAllAmmo: () => void;
  onHealPlayer: () => void;
  onResume: () => void;
  onStartNextWave: () => void;
}

const BLADE_MOD_ORDER: BladeEdgeModId[] = [
  'edge_std',
  'edge_thermal',
  'edge_arc',
  'edge_vamp',
];

export function ArmoryModal({
  snap,
  onSetTab,
  onBuyOrSelectWeapon,
  onBuyOrEquipAttachment,
  onBuyOrEquipBladeMod,
  onBuyOrEquipChrome,
  onUnequipChromeSlot,
  onRepairCore,
  onRefillAllAmmo,
  onHealPlayer,
  onResume,
  onStartNextWave,
}: ArmoryModalProps) {
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(snap.activeWeaponId);
  const [selectedSlot, setSelectedSlot] = useState<ChromeSlot>('spine');
  const [activeBlueprintId, setActiveBlueprintId] = useState<string | null>(null);

  const discount = snap.shopDiscountPct > 0 ? 0.85 : 1.0;
  const price = (base: number) => (base <= 0 ? 0 : Math.round(base * discount));

  const wSpec = WEAPON_SPECS[selectedWeapon];
  const wRt = snap.weapons[selectedWeapon];
  const wStats = computeWeaponStats(selectedWeapon, wRt.equipped, wRt.bladeMod);

  const blueprint = BUILD_BLUEPRINTS.find((b) => b.id === activeBlueprintId) ?? null;
  const slotImplants = getChromeForSlot(selectedSlot);
  const capPct = Math.min(100, (snap.usedCapacity / Math.max(1, snap.maxCapacity)) * 100);
  const isIntermissionReady = snap.enemiesRemaining === 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05080d]/94 p-3 sm:p-6">
      <div className="chamfer-md w-full max-w-6xl h-[92vh] bg-[#0b1118] border border-[#1e2d3d] flex flex-col overflow-hidden">
        {/* ======================================================== */}
        {/* HEADER & 2-TAB SWITCHER                                  */}
        {/* ======================================================== */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e2d3d] px-5 py-3.5 bg-[#080d13]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSetTab('ARMORY')}
              className={`chamfer-sm flex items-center gap-2 px-4 py-2 text-xs font-bold tracking-[0.18em] cursor-pointer border ${
                snap.workbenchTab === 'ARMORY'
                  ? 'bg-cyan-400 text-[#070b10] border-cyan-300'
                  : 'bg-[#0e1620] text-slate-300 border-[#1e2d3d] hover:border-cyan-400'
              }`}
            >
              <Wrench className="w-4 h-4" />
              <span>ARMORY · 12 WEAPONS</span>
            </button>
            <button
              type="button"
              onClick={() => onSetTab('CHROME')}
              className={`chamfer-sm flex items-center gap-2 px-4 py-2 text-xs font-bold tracking-[0.18em] cursor-pointer border ${
                snap.workbenchTab === 'CHROME'
                  ? 'bg-violet-400 text-[#070b10] border-violet-300'
                  : 'bg-[#0e1620] text-slate-300 border-[#1e2d3d] hover:border-violet-400'
              }`}
            >
              <Cpu className="w-4 h-4" />
              <span>CHROME RIG · 36 IMPLANTS</span>
            </button>
          </div>

          <div className="flex items-center gap-4 font-mono-num">
            {snap.shopDiscountPct > 0 && (
              <span className="text-[10px] px-2 py-1 bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-bold tracking-[0.14em]">
                SOUTH VAULT -{snap.shopDiscountPct}%
              </span>
            )}
            <div className="text-right">
              <div className="text-[9px] tracking-[0.2em] text-slate-400">GRANT CREDITS</div>
              <div className="font-display font-extrabold text-2xl leading-none text-amber-400">
                {snap.credits} CR
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isIntermissionReady && (
                <button
                  type="button"
                  onClick={onStartNextWave}
                  className="chamfer-sm flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-[#070b10] px-3.5 py-2 text-xs font-extrabold tracking-[0.14em] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>WAVE {snap.wave + 1}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onResume}
                className="chamfer-sm flex items-center gap-1 bg-[#14202d] hover:bg-[#1e2f42] border border-[#2a3f55] px-3 py-2 text-xs text-slate-200 tracking-[0.14em] cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>CLOSE</span>
              </button>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: ARMORY (12 WEAPONS + ATTACHMENTS + BLADE MODS)    */}
        {/* ======================================================== */}
        {snap.workbenchTab === 'ARMORY' ? (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
            {/* Left column: 12 weapons list */}
            <div className="lg:col-span-4 border-r border-[#1e2d3d] overflow-y-auto p-3 flex flex-col gap-1.5">
              {WEAPON_ORDER.map((id) => {
                const spec = WEAPON_SPECS[id];
                const rt = snap.weapons[id];
                const isSelected = id === selectedWeapon;
                const isEquipped = id === snap.activeWeaponId;
                const cost = price(spec.cost);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelectedWeapon(id)}
                    className={`w-full text-left px-3 py-2 border flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-[#12202e] border-cyan-400'
                        : 'bg-[#080d13] border-[#1a2634] hover:border-[#32485f]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono-num px-1 bg-[#162230] text-cyan-300">
                          {spec.hotkeyLabel}
                        </span>
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {spec.name}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 tracking-[0.12em] mt-0.5 flex items-center gap-2">
                        <span>{spec.category}</span>
                        {spec.isMelee && <span className="text-orange-400">MELEE</span>}
                        {spec.piercing && <span className="text-cyan-400">PIERCE</span>}
                      </div>
                    </div>
                    <div className="text-right font-mono-num text-[11px] shrink-0">
                      {isEquipped ? (
                        <span className="text-cyan-400 font-bold">ACTIVE</span>
                      ) : rt.unlocked ? (
                        <span className="text-slate-400">OWNED</span>
                      ) : (
                        <span className={snap.credits >= cost ? 'text-amber-400 font-bold' : 'text-red-400'}>
                          {cost} CR
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right column: Weapon inspector & modifications */}
            <div className="lg:col-span-8 overflow-y-auto p-5 flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1e2d3d] pb-4">
                <div>
                  <div className="text-[10px] tracking-[0.22em] text-cyan-400 font-semibold">
                    {wSpec.category} // KEY [{wSpec.hotkeyLabel}]
                  </div>
                  <h3 className="font-display font-extrabold text-3xl text-slate-100 tracking-[0.08em]">
                    {wSpec.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-xl">{wSpec.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onBuyOrSelectWeapon(selectedWeapon)}
                  disabled={!wRt.unlocked && snap.credits < price(wSpec.cost)}
                  className={`chamfer-sm px-5 py-2.5 font-display font-extrabold text-xl tracking-[0.16em] cursor-pointer ${
                    snap.activeWeaponId === selectedWeapon
                      ? 'bg-[#162636] text-cyan-300 border border-cyan-400'
                      : wRt.unlocked
                        ? 'bg-cyan-400 hover:bg-cyan-300 text-[#070b10]'
                        : snap.credits >= price(wSpec.cost)
                          ? 'bg-amber-400 hover:bg-amber-300 text-[#070b10]'
                          : 'bg-[#111923] text-slate-500 border border-[#1e2d3d] cursor-not-allowed'
                  }`}
                >
                  {snap.activeWeaponId === selectedWeapon
                    ? 'EQUIPPED'
                    : wRt.unlocked
                      ? 'EQUIP WEAPON'
                      : `UNLOCK · ${price(wSpec.cost)} CR`}
                </button>
              </div>

              {/* Weapon stat grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono-num">
                <StatBox
                  label="DAMAGE"
                  value={wStats.pellets > 1 ? `${wStats.damage}×${wStats.pellets}` : String(wStats.damage)}
                />
                <StatBox label="HEADER CRIT" value={`${wStats.critMultiplier.toFixed(2)}×`} />
                <StatBox label={wSpec.isMelee ? 'SWING RPM' : 'FIRE RATE'} value={`${wStats.rpm} RPM`} />
                <StatBox
                  label={wSpec.isMelee ? 'DEFLECT' : 'MAG / RELOAD'}
                  value={wSpec.isMelee ? 'RMB PARRY' : `${wStats.magSize} · ${wStats.reloadTime.toFixed(1)}s`}
                />
              </div>

              {/* Attachments (Firearms) OR Blade Edge Mods (Melee) */}
              {wSpec.isMelee ? (
                <div>
                  <div className="text-[11px] tracking-[0.2em] text-orange-400 font-bold mb-2.5 flex items-center gap-1.5">
                    <Sword className="w-3.5 h-3.5" />
                    <span>BLADE EDGE MODIFICATIONS</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {BLADE_MOD_ORDER.map((modId) => {
                      const mod = BLADE_EDGE_MODS[modId];
                      const owned = wRt.ownedBladeMods.includes(modId);
                      const eq = wRt.bladeMod === modId;
                      const cost = price(mod.cost);
                      return (
                        <button
                          key={modId}
                          type="button"
                          disabled={!wRt.unlocked || (!owned && snap.credits < cost)}
                          onClick={() => onBuyOrEquipBladeMod(selectedWeapon, modId)}
                          className={`text-left p-3 border cursor-pointer ${
                            eq
                              ? 'bg-[#122230] border-cyan-400'
                              : !wRt.unlocked
                                ? 'bg-[#080d13] border-[#16202b] opacity-50 cursor-not-allowed'
                                : 'bg-[#080d13] border-[#1e2d3d] hover:border-cyan-400/70'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-100">{mod.name}</span>
                            <span className="text-[10px] font-mono-num">
                              {eq ? (
                                <span className="text-cyan-400 font-bold">EQUIPPED</span>
                              ) : owned ? (
                                <span className="text-slate-400">OWNED</span>
                              ) : (
                                <span className={snap.credits >= cost ? 'text-amber-400 font-bold' : 'text-red-400'}>
                                  {cost} CR
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1">{mod.summary}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {ATTACHMENT_SLOTS.map(({ slot, label }) => (
                    <div key={slot} className="bg-[#080d13] border border-[#1a2634] p-3">
                      <div className="text-[10px] tracking-[0.2em] text-cyan-400 font-bold mb-2">
                        {label}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {getAttachmentsForSlot(slot).map((att) => {
                          const owned = wRt.ownedAttachments.includes(att.id);
                          const eq = wRt.equipped[slot] === att.id;
                          const cost = price(att.cost);
                          return (
                            <button
                              key={att.id}
                              type="button"
                              disabled={!wRt.unlocked || (!owned && snap.credits < cost)}
                              onClick={() => onBuyOrEquipAttachment(selectedWeapon, att.id)}
                              className={`text-left px-2.5 py-2 border text-xs cursor-pointer ${
                                eq
                                  ? 'bg-[#122230] border-cyan-400'
                                  : !wRt.unlocked
                                    ? 'bg-[#090e14] border-[#151f2b] opacity-50 cursor-not-allowed'
                                    : 'bg-[#0b1118] border-[#1e2d3d] hover:border-cyan-400/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-100">{att.name}</span>
                                <span className="text-[10px] font-mono-num">
                                  {eq ? (
                                    <Check className="w-3.5 h-3.5 text-cyan-400" />
                                  ) : owned ? (
                                    <span className="text-slate-400">USE</span>
                                  ) : (
                                    <span className={snap.credits >= cost ? 'text-amber-400' : 'text-red-400'}>
                                      {cost} CR
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{att.summary}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Facility Support & Wing Status */}
              <div className="border-t border-[#1e2d3d] pt-4 flex flex-col gap-3">
                <div className="text-[10px] tracking-[0.2em] text-slate-400 font-semibold">
                  FIELD SUPPORT
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={onHealPlayer}
                    disabled={snap.playerHp >= snap.playerMaxHp || snap.credits < price(80)}
                    className="flex items-center justify-between border border-[#1e2d3d] bg-[#080d13] hover:border-cyan-400 disabled:opacity-45 px-3 py-2.5 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <Heart className="w-4 h-4 text-red-400" /> +45 HP
                    </span>
                    <span className="font-mono-num text-amber-400 font-bold">{price(80)} CR</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRefillAllAmmo}
                    disabled={snap.credits < price(90)}
                    className="flex items-center justify-between border border-[#1e2d3d] bg-[#080d13] hover:border-cyan-400 disabled:opacity-45 px-3 py-2.5 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <Package className="w-4 h-4 text-cyan-400" /> FULL AMMO
                    </span>
                    <span className="font-mono-num text-amber-400 font-bold">{price(90)} CR</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRepairCore}
                    disabled={snap.coreIntegrity >= 100 || snap.credits < price(120)}
                    className="flex items-center justify-between border border-[#1e2d3d] bg-[#080d13] hover:border-cyan-400 disabled:opacity-45 px-3 py-2.5 text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <Shield className="w-4 h-4 text-cyan-400" /> +25% CORE
                    </span>
                    <span className="font-mono-num text-amber-400 font-bold">{price(120)} CR</span>
                  </button>
                </div>

                {/* 4 Research Wings status reminder (walk up to doors and press [E]) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                  {(['north', 'east', 'south', 'west'] as const).map((wid) => {
                    const w = snap.wings[wid];
                    return (
                      <div
                        key={wid}
                        className={`p-2 border ${
                          w.unlocked
                            ? 'bg-cyan-950/30 border-cyan-500/50 text-cyan-200'
                            : 'bg-[#080d13] border-[#1a2634] text-slate-400'
                        }`}
                      >
                        <div className="font-bold flex items-center justify-between">
                          <span>{wid.toUpperCase()}</span>
                          {w.unlocked ? (
                            <span className="text-cyan-400">OPEN</span>
                          ) : (
                            <span className="font-mono-num text-amber-400">{w.cost} CR</span>
                          )}
                        </div>
                        <div className="text-[9px] mt-0.5 leading-tight">{w.perkLabel}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* TAB 2: CHROME RIG (36 IMPLANTS + BODY SILHOUETTE)        */
          /* ======================================================== */
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
            {/* Left column: Capacity bar, interactive 9-slot SVG body silhouette & Blueprints */}
            <div className="lg:col-span-5 border-r border-[#1e2d3d] overflow-y-auto p-4 flex flex-col gap-4">
              {/* Neural Capacity meter */}
              <div className="bg-[#080d13] border border-[#1e2d3d] p-3">
                <div className="flex items-center justify-between text-[11px] font-mono-num mb-1.5">
                  <span className="text-violet-300 font-bold tracking-[0.16em]">
                    NEURAL CAPACITY
                  </span>
                  <span className="text-slate-100 font-bold">
                    {snap.usedCapacity} / {snap.maxCapacity}
                  </span>
                </div>
                <div className="h-2.5 bg-[#05080d] border border-[#1e2d3d] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      capPct > 90 ? 'bg-amber-400' : 'bg-violet-400'
                    }`}
                    style={{ width: `${capPct}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  +16 Cap per Wave · +35 Cap East Wing · +40 Cap Bionic Capacity Bus
                </div>
              </div>

              {/* Interactive SVG 9-Slot Body Silhouette */}
              <div className="bg-[#080d13] border border-[#1e2d3d] p-3 flex flex-col items-center">
                <div className="text-[10px] tracking-[0.2em] text-slate-400 self-start mb-1">
                  SELECT BODY SLOT (9 SLOTS · 36 IMPLANTS)
                </div>
                <svg viewBox="0 0 200 310" className="w-full max-w-[230px] h-auto">
                  {/* Stylized cybernetic human silhouette */}
                  <g fill="#121e2b" stroke="#2c4157" strokeWidth="1.5">
                    <circle cx="100" cy="36" r="20" />
                    <path d="M 72 64 L 128 64 L 138 148 L 120 156 L 80 156 L 62 148 Z" />
                    <path d="M 62 72 L 32 138 L 24 192 L 38 194 L 54 144 L 68 98 Z" />
                    <path d="M 138 72 L 168 138 L 176 192 L 162 194 L 146 144 L 132 98 Z" />
                    <path d="M 78 158 L 96 158 L 92 288 L 72 288 Z" />
                    <path d="M 104 158 L 122 158 L 128 288 L 108 288 Z" />
                  </g>
                  {/* Spine accent line */}
                  <line x1="100" y1="56" x2="100" y2="152" stroke="#22d3ee" strokeWidth="2" strokeOpacity="0.45" />

                  {/* Clickable slot nodes */}
                  {CHROME_SLOTS.map((s) => {
                    const equippedId = snap.chrome.equipped[s.slot];
                    const isSel = selectedSlot === s.slot;
                    const inBlueprint =
                      blueprint?.chromeIds.some((cid) => CHROME_BY_ID[cid]?.slot === s.slot) ??
                      false;
                    return (
                      <g
                        key={s.slot}
                        onClick={() => setSelectedSlot(s.slot)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={s.bodyX}
                          cy={s.bodyY}
                          r={isSel ? 15 : 12}
                          fill={
                            isSel
                              ? '#22d3ee'
                              : equippedId
                                ? '#3b1f69'
                                : '#0b1118'
                          }
                          stroke={
                            isSel
                              ? '#f8fafc'
                              : inBlueprint
                                ? '#f59e0b'
                                : equippedId
                                  ? '#a78bfa'
                                  : '#3b526a'
                          }
                          strokeWidth={isSel ? 2.5 : inBlueprint ? 2.2 : 1.5}
                        />
                        <text
                          x={s.bodyX}
                          y={s.bodyY + 3}
                          textAnchor="middle"
                          fontSize="7.5"
                          fontWeight="700"
                          fill={isSel ? '#070b10' : equippedId ? '#e9d5ff' : '#94a3b8'}
                        >
                          {s.short}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Quick slot chips for easy clicking */}
                <div className="grid grid-cols-3 gap-1 w-full mt-2">
                  {CHROME_SLOTS.map((s) => {
                    const eq = snap.chrome.equipped[s.slot];
                    return (
                      <button
                        key={s.slot}
                        type="button"
                        onClick={() => setSelectedSlot(s.slot)}
                        className={`px-1.5 py-1 text-[9px] font-mono-num border truncate cursor-pointer ${
                          selectedSlot === s.slot
                            ? 'bg-cyan-400 text-[#070b10] border-cyan-300 font-bold'
                            : eq
                              ? 'bg-violet-950/50 text-violet-200 border-violet-500/60'
                              : 'bg-[#0b1118] text-slate-400 border-[#1c2a3a]'
                        }`}
                      >
                        {s.short}
                        {eq ? `·${CHROME_BY_ID[eq]?.shortCode}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Build Blueprint Highlight Guides */}
              <div className="bg-[#080d13] border border-[#1e2d3d] p-3">
                <div className="text-[10px] tracking-[0.2em] text-amber-400 font-bold mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>BUILD BLUEPRINTS (HIGHLIGHT GUIDE)</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BUILD_BLUEPRINTS.map((bp) => {
                    const on = activeBlueprintId === bp.id;
                    return (
                      <button
                        key={bp.id}
                        type="button"
                        onClick={() => setActiveBlueprintId(on ? null : bp.id)}
                        className={`text-left p-2 border text-[10px] cursor-pointer ${
                          on
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#0b1118] border-[#1a2634] text-slate-300 hover:border-amber-400/50'
                        }`}
                      >
                        <div className="font-bold tracking-[0.08em]">{bp.name}</div>
                        <div className="text-[9px] text-slate-400 mt-0.5 truncate">
                          {bp.recommendedWeapon}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {blueprint && (
                  <div className="text-[10px] text-amber-200/90 mt-2 border-t border-[#1e2d3d] pt-1.5">
                    {blueprint.tagline}
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Active Synergies + 4 Implants for Selected Body Slot */}
            <div className="lg:col-span-7 overflow-y-auto p-5 flex flex-col gap-4">
              {/* Active Synergies Strip */}
              <div className="bg-[#080d13] border border-[#1e2d3d] p-3">
                <div className="text-[10px] tracking-[0.2em] text-slate-400 font-bold mb-1.5">
                  ACTIVE SYNERGY SET BONUSES (2PC / 3PC)
                </div>
                {snap.synergies.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    Equip 2+ implants sharing a synergy tag (CHRONO, BLADE, PISTOL, VOLT, PHANTOM, TITAN) to activate set bonuses.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {snap.synergies.map((s) => (
                      <div
                        key={s.tag}
                        className="px-2.5 py-1 border bg-[#0b1118] text-[10px]"
                        style={{ borderColor: SYNERGY_INFO[s.tag].color }}
                      >
                        <span
                          className="font-mono-num font-bold mr-1.5"
                          style={{ color: SYNERGY_INFO[s.tag].color }}
                        >
                          {s.label} {s.count}PC
                        </span>
                        <span className="text-slate-300">{s.bonusText}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Slot title & Unequip */}
              <div className="flex items-center justify-between border-b border-[#1e2d3d] pb-2.5">
                <div>
                  <div className="text-[10px] tracking-[0.22em] text-violet-400 font-semibold">
                    IMPLANT SLOT
                  </div>
                  <h3 className="font-display font-extrabold text-3xl tracking-[0.1em] text-slate-100">
                    {CHROME_SLOTS.find((s) => s.slot === selectedSlot)?.label}
                  </h3>
                </div>
                {snap.chrome.equipped[selectedSlot] && (
                  <button
                    type="button"
                    onClick={() => onUnequipChromeSlot(selectedSlot)}
                    className="chamfer-sm border border-red-500/60 bg-red-950/40 hover:bg-red-900/50 text-red-300 px-3 py-1.5 text-xs font-bold tracking-[0.14em] cursor-pointer"
                  >
                    UNEQUIP SLOT
                  </button>
                )}
              </div>

              {/* 4 Implant cards */}
              <div className="grid grid-cols-1 gap-3">
                {slotImplants.map((spec) => {
                  const owned = snap.chrome.owned.includes(spec.id);
                  const equipped = snap.chrome.equipped[selectedSlot] === spec.id;
                  const highlighted = blueprint?.chromeIds.includes(spec.id) ?? false;
                  const cost = price(spec.cost);

                  const currentInSlot = snap.chrome.equipped[selectedSlot];
                  const prevCap = currentInSlot ? CHROME_BY_ID[currentInSlot]?.capacityCost ?? 0 : 0;
                  const prevBonus = currentInSlot === 'skl_capbus' ? 40 : 0;
                  const nextBonus = spec.id === 'skl_capbus' ? 40 : 0;
                  const fitsCap =
                    snap.usedCapacity - prevCap + spec.capacityCost <=
                    snap.maxCapacity - prevBonus + nextBonus;

                  return (
                    <div
                      key={spec.id}
                      className={`p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        equipped
                          ? 'bg-[#13182a] border-violet-400'
                          : highlighted
                            ? 'bg-[#171612] border-amber-400'
                            : 'bg-[#080d13] border-[#1e2d3d]'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display font-bold text-xl tracking-[0.06em] text-slate-100">
                            {spec.name}
                          </span>
                          <span
                            className={`text-[9px] font-mono-num font-bold px-1.5 py-0.5 border ${
                              spec.kind === 'ACTIVE'
                                ? 'border-cyan-400/70 text-cyan-300 bg-cyan-950/40'
                                : spec.kind === 'VISUAL'
                                  ? 'border-amber-400/70 text-amber-300 bg-amber-950/40'
                                  : 'border-slate-500/60 text-slate-300 bg-slate-900/50'
                            }`}
                          >
                            {spec.kind}
                            {spec.keyHint ? ` [${spec.keyHint}]` : ''}
                          </span>
                          {highlighted && (
                            <span className="text-[9px] font-mono-num font-bold px-1.5 py-0.5 bg-amber-400 text-[#070b10]">
                              BLUEPRINT
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-200 mt-1">{spec.summary}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{spec.gimmick}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {spec.tags.map((tag) => (
                            <span
                              key={tag}
                              className="text-[9px] font-mono-num font-bold px-1.5 py-0.5 border"
                              style={{
                                borderColor: SYNERGY_INFO[tag].color,
                                color: SYNERGY_INFO[tag].color,
                              }}
                            >
                              {tag}
                            </span>
                          ))}
                          <span className="text-[10px] font-mono-num text-violet-300 ml-1">
                            {spec.id === 'skl_capbus'
                              ? '+40 MAX CAP'
                              : `${spec.capacityCost} CAP`}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={equipped || (!owned && snap.credits < cost) || !fitsCap}
                        onClick={() => onBuyOrEquipChrome(spec.id)}
                        className={`chamfer-sm shrink-0 px-4 py-2.5 text-xs font-mono-num font-bold tracking-[0.14em] cursor-pointer flex items-center gap-1.5 ${
                          equipped
                            ? 'bg-violet-500/30 border border-violet-400 text-violet-200 cursor-default'
                            : !fitsCap
                              ? 'bg-[#12161e] border border-red-500/40 text-red-400 cursor-not-allowed'
                              : owned
                                ? 'bg-violet-400 hover:bg-violet-300 text-[#070b10]'
                                : snap.credits >= cost
                                  ? 'bg-amber-400 hover:bg-amber-300 text-[#070b10]'
                                  : 'bg-[#111923] border border-[#1e2d3d] text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> INSTALLED
                          </>
                        ) : !fitsCap ? (
                          <>
                            <Lock className="w-3.5 h-3.5" /> OVER CAP
                          </>
                        ) : owned ? (
                          'INSTALL'
                        ) : (
                          `BUY ${cost} CR`
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[#080d13] border border-[#1a2634] px-3 py-2">
      <div className="text-[9px] tracking-[0.18em] text-slate-400">{label}</div>
      <div className="font-bold text-sm text-slate-100 mt-0.5">{value}</div>
    </div>
  );
}
