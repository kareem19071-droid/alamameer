import React from 'react';
import {
  CheckSquare,
  Clock,
  Crosshair,
  EyeOff,
  Footprints,
  Link2,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import { DroppedKnife, Hero, HeroId } from '../types/game';
import { HeroPortrait } from './HeroPortraits';

interface AbilityBarProps {
  heroes: Hero[];
  selectedHeroId: HeroId;
  selectedHeroIds: HeroId[];
  multiSelectMode: boolean;
  activeTargetingAbilityId: string | null;
  tacticalMode: boolean;
  droppedKnife: DroppedKnife | null;
  onSelectHero: (id: HeroId, toggleModifier?: boolean) => void;
  onToggleMultiSelectMode: () => void;
  onSelectAllHeroes: () => void;
  onToggleCrouch: () => void;
  onSelectAbility: (abilityId: string) => void;
  onPickupKnife: () => void;
  onToggleTacticalMode: () => void;
  onExecuteTacticalPlan: () => void;
}

export const AbilityBar: React.FC<AbilityBarProps> = ({
  heroes,
  selectedHeroId,
  selectedHeroIds,
  multiSelectMode,
  activeTargetingAbilityId,
  tacticalMode,
  droppedKnife,
  onSelectHero,
  onToggleMultiSelectMode,
  onSelectAllHeroes,
  onToggleCrouch,
  onSelectAbility,
  onPickupKnife,
  onToggleTacticalMode,
  onExecuteTacticalPlan,
}) => {
  const activeHero = heroes.find((h) => h.id === selectedHeroId) || heroes[0];
  const queuedCount = heroes.filter((h) => h.queued && (h.queued.moveTarget || h.queued.ability)).length;
  const allSelected = selectedHeroIds.length === heroes.filter((h) => h.hp > 0).length;
  const karim = heroes.find((h) => h.id === 'karim');
  const knifeOnGround = Boolean(droppedKnife && droppedKnife.flightProgress >= 1 && karim && karim.hp > 0);

  const getAbilityIcon = (id: string) => {
    switch (id) {
      case 'knife':
        return <Swords className="w-4 h-4" />;
      case 'knife_throw':
        return <Send className="w-4 h-4" />;
      case 'karim_punch':
      case 'punch':
        return <ShieldAlert className="w-4 h-4" />;
      case 'rifle':
        return <Crosshair className="w-4 h-4" />;
      case 'coin':
        return <Sparkles className="w-4 h-4" />;
      case 'disguise':
        return <EyeOff className="w-4 h-4" />;
      case 'carry':
        return <Footprints className="w-4 h-4" />;
      case 'rope':
        return <Link2 className="w-4 h-4" />;
      default:
        return <Swords className="w-4 h-4" />;
    }
  };

  const abilitiesColsClass =
    activeHero.abilities.length >= 3
      ? 'grid-cols-3'
      : activeHero.abilities.length === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  return (
    <div className="w-full bg-[#1C100C]/95 border-t border-[#F4A261]/25 backdrop-blur-md px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col gap-1.5">
      {/* Row 1: Crouch + Pickup Knife Prompt (when dropped) + Tactical Pause/Execute */}
      <div className="flex items-center justify-between gap-1.5">
        {/* Crouch Toggle */}
        <button
          type="button"
          onClick={onToggleCrouch}
          className={`min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-bold border transition-colors shrink-0 ${
            activeHero.crouched
              ? 'bg-[#2A9D8F]/25 border-[#2A9D8F] text-[#B7E4C7]'
              : 'bg-[#2D1A13] border-[#F4A261]/25 text-[#FDF0D5]'
          }`}
        >
          <EyeOff className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">{activeHero.crouched ? 'تسلل: شغّال' : 'انحناء'}</span>
        </button>

        {/* Pickup Knife Prompt when Karim's knife lies on ground */}
        {knifeOnGround && (
          <button
            type="button"
            onClick={onPickupKnife}
            className="min-h-[40px] px-2.5 rounded-xl bg-[#E9C46A] hover:bg-[#FFE082] border border-[#FFF3C4] text-[#140B08] font-extrabold text-xs flex items-center gap-1 shadow-md active:scale-95 transition-transform animate-pulse"
          >
            <Swords className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">التقط السكين</span>
          </button>
        )}

        {/* Tactical Planning Mode / Execute Button */}
        {tacticalMode ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onExecuteTacticalPlan}
              className="min-h-[40px] px-3 rounded-xl bg-[#38BDF8] text-[#0F172A] font-extrabold text-xs flex items-center gap-1.5 shadow-md active:scale-95 transition-transform"
            >
              <Play className="w-4 h-4 fill-current" />
              <span className="whitespace-nowrap">
                نفّذ {queuedCount > 0 ? `(${queuedCount})` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleTacticalMode}
              className="min-h-[40px] px-2.5 rounded-xl bg-[#2D1A13] border border-[#38BDF8]/40 text-[#BAE6FD] text-xs font-bold"
            >
              إلغاء
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleTacticalMode}
            className="min-h-[40px] px-3 rounded-xl bg-[#1E293B] border border-[#38BDF8]/45 text-[#E0F2FE] font-bold text-xs flex items-center gap-1.5 active:scale-95 transition-transform shrink-0"
          >
            <Clock className="w-4 h-4 text-[#38BDF8]" />
            <span className="whitespace-nowrap">تخطيط</span>
          </button>
        )}
      </div>

      {/* Row 2: Active Hero Abilities with SVG Cooldown Rings & PC Hotkey Badges */}
      <div className={`grid ${abilitiesColsClass} gap-1.5`}>
        {activeHero.abilities.map((ab) => {
          const cd = activeHero.cooldowns[ab.id] || 0;
          const pct = cd > 0 ? Math.min(1, cd / ab.cooldown) : 0;
          const isTargeting = activeTargetingAbilityId === ab.id;
          const ammo = ab.maxAmmo !== undefined ? activeHero.ammo[ab.id] ?? 0 : null;
          const outOfAmmo = ammo !== null && ammo <= 0;

          const missingKnife =
            activeHero.id === 'karim' &&
            activeHero.hasKnife === false &&
            (ab.id === 'knife' || ab.id === 'knife_throw');
          const punchBlockedByKnife =
            activeHero.id === 'karim' &&
            activeHero.hasKnife !== false &&
            ab.id === 'karim_punch';

          const disabled = cd > 0 || outOfAmmo || missingKnife || punchBlockedByKnife;
          const carrying = ab.id === 'carry' && Boolean(activeHero.carryingEnemyId);
          const radius = 17;
          const circ = 2 * Math.PI * radius;

          return (
            <button
              key={ab.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectAbility(ab.id)}
              className={`relative min-h-[46px] px-2 py-1 rounded-xl flex items-center gap-1.5 border transition-transform active:scale-95 min-w-0 ${
                isTargeting
                  ? 'bg-[#E76F51] border-[#FFE082] text-[#140B08] shadow-md'
                  : carrying
                  ? 'bg-[#2A9D8F] border-[#B7E4C7] text-[#140B08]'
                  : disabled
                  ? 'bg-[#241510] border-[#F4A261]/15 text-[#FDF0D5]/45'
                  : 'bg-[#361E15] border-[#E9C46A]/45 text-[#FDF0D5] hover:border-[#E9C46A]'
              }`}
            >
              <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
                <svg className="absolute inset-0 w-8 h-8 -rotate-90" viewBox="0 0 40 40">
                  <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="none"
                    stroke="rgba(253, 240, 213, 0.14)"
                    strokeWidth="2.8"
                  />
                  {cd > 0 && (
                    <circle
                      cx="20"
                      cy="20"
                      r={radius}
                      fill="none"
                      stroke="#F4A261"
                      strokeWidth="3"
                      strokeDasharray={circ}
                      strokeDashoffset={circ * (1 - pct)}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                {cd > 0 ? (
                  <span className="text-[11px] font-bold tabular-nums text-[#F4A261]">
                    {Math.ceil(cd)}
                  </span>
                ) : (
                  getAbilityIcon(ab.id)
                )}
              </div>

              <div className="flex flex-col items-start text-right leading-tight min-w-0 flex-1">
                <div className="w-full flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold truncate">
                    {carrying ? 'نزّل / خبّي' : ab.shortAr}
                  </span>
                  {ab.shortcutKey && (
                    <kbd className="hidden [@media(pointer:fine)]:inline-flex items-center justify-center px-1 py-0.5 rounded bg-[#140B08]/70 border border-[#F4A261]/35 text-[9px] font-extrabold text-[#E9C46A] leading-none shrink-0">
                      {ab.shortcutKey}
                    </kbd>
                  )}
                </div>
                {missingKnife && (
                  <span className="text-[10px] font-bold text-[#E76F51] truncate">
                    بدون سكين
                  </span>
                )}
                {punchBlockedByKnife && (
                  <span className="text-[10px] opacity-75 truncate">
                    لما السكين يقع
                  </span>
                )}
                {ammo !== null && (
                  <span className="text-[10px] tabular-nums opacity-85">
                    ذخيرة: {ammo}/{ab.maxAmmo}
                  </span>
                )}
                {ab.id === 'disguise' && activeHero.disguiseTimer > 0 && (
                  <span className="text-[10px] tabular-nums text-[#8AB17D]">
                    متنكّر {Math.ceil(activeHero.disguiseTimer)}ث
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Row 3: Multi-Select Bar (Touch + PC Selection Counter) */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSelectAllHeroes}
            className={`min-h-[34px] px-2.5 rounded-lg font-bold flex items-center gap-1 border transition-colors ${
              allSelected
                ? 'bg-[#E9C46A] border-[#FFE082] text-[#140B08]'
                : 'bg-[#2A1812] border-[#F4A261]/25 text-[#FDF0D5]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>الكل</span>
          </button>

          <button
            type="button"
            onClick={onToggleMultiSelectMode}
            className={`min-h-[34px] px-2.5 rounded-lg font-bold flex items-center gap-1 border transition-colors ${
              multiSelectMode
                ? 'bg-[#2A9D8F]/30 border-[#2A9D8F] text-[#B7E4C7]'
                : 'bg-[#2A1812] border-[#F4A261]/25 text-[#FDF0D5]/85'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>تحديد متعدد</span>
          </button>
        </div>

        <div className="text-[#E9C46A] font-bold tabular-nums px-1">
          محدد: {selectedHeroIds.length} / {heroes.length}
        </div>
      </div>

      {/* Row 4: 5-Hero Squad Selector Strip (fits portrait phone & PC cleanly) */}
      <div className="grid grid-cols-5 gap-1">
        {heroes.map((hero) => {
          const isPrimary = hero.id === selectedHeroId;
          const isInGroup = selectedHeroIds.includes(hero.id);
          const hpPct = Math.max(0, Math.round((hero.hp / hero.maxHp) * 100));
          const hasQueued = Boolean(hero.queued && (hero.queued.moveTarget || hero.queued.ability));
          const noKnifeBadge = hero.id === 'karim' && hero.hasKnife === false;
          return (
            <button
              key={hero.id}
              type="button"
              onClick={(e) => onSelectHero(hero.id, e.shiftKey || e.ctrlKey || e.metaKey)}
              onDoubleClick={onSelectAllHeroes}
              className={`relative min-h-[60px] rounded-xl px-1 py-1 flex flex-col items-center justify-between gap-1 border transition-all text-center ${
                isPrimary
                  ? 'bg-[#3A2016] border-[#E9C46A] shadow-md'
                  : isInGroup
                  ? 'bg-[#2E1A13] border-[#FDF0D5]/70'
                  : 'bg-[#24140F] border-[#F4A261]/15 opacity-80 hover:opacity-100'
              }`}
            >
              <div className="relative">
                <HeroPortrait heroId={hero.id} className="w-8 h-8 rounded-lg shrink-0" />
                {hasQueued && (
                  <span className="absolute -top-1 -left-1 px-1 rounded bg-[#38BDF8] text-[#0F172A] text-[8px] font-extrabold leading-tight">
                    خطة
                  </span>
                )}
                {noKnifeBadge && !hasQueued && (
                  <span className="absolute -top-1 -right-1 px-1 rounded bg-[#E76F51] text-[#140B08] text-[8px] font-extrabold leading-tight">
                    بدون سكين
                  </span>
                )}
              </div>
              <div className="w-full min-w-0">
                <div className="text-[10px] font-bold truncate text-[#FDF0D5] leading-tight">
                  {hero.nameAr}
                </div>
                <div className="w-full h-1 bg-[#140B08] rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${hpPct}%`,
                      backgroundColor: hpPct > 40 ? hero.color : '#EF233C',
                    }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

