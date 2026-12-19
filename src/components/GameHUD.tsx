import {
  AlertTriangle,
  Backpack,
  BookOpen,
  Compass,
  Droplets,
  Flame,
  Hammer,
  Heart,
  Map as MapIcon,
  Moon,
  Pause,
  Shield,
  Thermometer,
  Utensils,
  Zap,
} from 'lucide-react';
import { HudSnapshot, EquipmentId } from '../game/types';

interface GameHUDProps {
  snap: HudSnapshot;
  onOpenInventory: () => void;
  onOpenCrafting: () => void;
  onOpenMap: () => void;
  onOpenJournal: () => void;
  onPause: () => void;
  onEquip: (eq: EquipmentId) => void;
  onInteract: () => void;
}

function VitalBar({
  icon: Icon,
  label,
  value,
  color,
  suffix = '%',
}: {
  icon: typeof Heart;
  label: string;
  value: number;
  color: string;
  suffix?: string;
}) {
  const pct = suffix === '°C' ? Math.max(0, Math.min(100, ((value - 32) / 8) * 100)) : Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 sm:min-w-[116px]">
      <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" style={{ color }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] leading-none mb-0.5 sm:mb-1 text-[#d9e4d5]">
          <span className="truncate">{label}</span>
          <span className="font-mono-nums shrink-0">{suffix === '°C' ? `${value.toFixed(0)}°` : `${Math.round(value)}`}</span>
        </div>
        <div className="w-full h-1 sm:h-1.5 bg-[#09120c]/90 rounded-sm overflow-hidden border border-white/10">
          <div className="h-full transition-all duration-150" style={{ width: `${pct}%`, backgroundColor: color }} />
        </div>
      </div>
    </div>
  );
}

function formatHour(h: number): string {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h % 1) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function GameHUD({
  snap,
  onOpenInventory,
  onOpenCrafting,
  onOpenMap,
  onOpenJournal,
  onPause,
  onEquip,
  onInteract,
}: GameHUDProps) {
  const st = snap.stats;
  const activeObjectives = snap.objectives.filter((o) => !o.completed).slice(0, 3);
  const firstActiveObj = activeObjectives[0];
  const doneMain = snap.objectives.filter((o) => !o.secondary && o.completed).length;
  const totalMain = snap.objectives.filter((o) => !o.secondary).length;

  const slots: { id: EquipmentId; key: string; label: string; available: boolean }[] = [
    { id: 'mao', key: '1', label: 'Mãos', available: true },
    { id: 'lanca', key: '2', label: 'Lança', available: (snap.inventory.lanca || 0) > 0 },
    { id: 'arco', key: '3', label: `Arco (${snap.inventory.flecha || 0})`, available: (snap.inventory.arco || 0) > 0 },
    { id: 'tocha', key: '4', label: 'Tocha', available: (snap.inventory.tocha || 0) > 0 },
    { id: 'machado', key: '5', label: 'Machado', available: (snap.inventory.machado || 0) > 0 },
  ];

  const weatherLabel =
    snap.weather === 'storm' ? 'Tempestade' : snap.weather === 'rain' ? 'Chuva' : snap.weather === 'mist' ? 'Neblina' : 'Céu aberto';

  const statusChips =
    st.poisoned > 1 || st.injured > 15 || snap.isStealth || snap.inWater || snap.onRaft || snap.dangerAlert;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between safe-area-pad sm:p-4">
      {/* Top Area: Stacked cleanly on mobile (<640px), side-by-side on desktop */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 w-full">
        {/* Mobile Row 1: Compact Chapter badge + Action bar */}
        <div className="flex sm:hidden items-center justify-between gap-2 w-full">
          <div className="min-w-0 bg-[#0b150f]/86 border border-[#8ba884]/25 rounded px-2.5 py-1.5">
            <div className="text-[10px] font-semibold text-[#d9a441] truncate">
              Cap. {snap.chapterId} · {formatHour(snap.hour)}
            </div>
            <div className="text-[9px] text-[#9eb299] truncate">{weatherLabel} · {doneMain}/{totalMain}</div>
          </div>
          <div className="flex items-center gap-0.5 bg-[#0b150f]/86 border border-[#8ba884]/25 rounded p-0.5 pointer-events-auto shrink-0">
            <button onClick={onOpenInventory} aria-label="Inventário" title="Inventário (I)" className="p-1.5 text-[#dfe8dc] active:bg-[#1a2e20] rounded cursor-pointer">
              <Backpack className="w-4 h-4" />
            </button>
            <button onClick={onOpenCrafting} aria-label="Fabricar" title="Fabricar (C)" className="p-1.5 text-[#dfe8dc] active:bg-[#1a2e20] rounded cursor-pointer">
              <Hammer className="w-4 h-4" />
            </button>
            <button onClick={onOpenMap} aria-label="Mapa" title="Mapa (M)" className="p-1.5 text-[#dfe8dc] active:bg-[#1a2e20] rounded cursor-pointer">
              <MapIcon className="w-4 h-4" />
            </button>
            <button onClick={onOpenJournal} aria-label="Diário" title="Diário (J)" className="p-1.5 text-[#dfe8dc] active:bg-[#1a2e20] rounded cursor-pointer">
              <BookOpen className="w-4 h-4" />
            </button>
            <button onClick={onPause} aria-label="Pausar" title="Pausar (Esc)" className="p-1.5 text-[#dfe8dc] active:bg-[#1a2e20] rounded cursor-pointer">
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Survival Panel (Full-width compact 3-col on mobile, auto-width on desktop) */}
        <div className="w-full sm:w-auto bg-[#0b150f]/86 border border-[#8ba884]/25 rounded px-2.5 py-2 sm:px-3 sm:py-2.5 pointer-events-auto">
          <div className="grid grid-cols-3 gap-x-2.5 sm:gap-x-3 gap-y-1.5 sm:gap-y-2">
            <VitalBar icon={Heart} label="Vida" value={st.health} color={st.health < 35 ? '#e05348' : '#57b86f'} />
            <VitalBar icon={Utensils} label="Fome" value={st.hunger} color="#d99a3b" />
            <VitalBar icon={Droplets} label="Sede" value={st.thirst} color="#4aa3d6" />
            <VitalBar icon={Zap} label="Energia" value={st.energy} color="#d4cf52" />
            <VitalBar icon={Moon} label="Sono" value={st.sleep} color="#9e8cc9" />
            <VitalBar icon={Thermometer} label="Temp." value={st.temperature} color={st.temperature < 35.2 ? '#61a5e0' : '#d6824b'} suffix="°C" />
          </div>
          {statusChips && (
            <div className="mt-1.5 sm:mt-2 pt-1 sm:pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] sm:text-[11px]">
              {st.poisoned > 1 && (
                <span className="text-[#c5e063] font-medium flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Veneno ({Math.round(st.poisoned)})
                </span>
              )}
              {st.injured > 15 && (
                <span className="text-[#f08b6f] font-medium">Ferimento ({Math.round(st.injured)})</span>
              )}
              {snap.isStealth && (
                <span className="text-[#9fd4b2] flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Furtivo
                </span>
              )}
              {snap.inWater && <span className="text-[#78c6ed]">Nadando</span>}
              {snap.onRaft && <span className="text-[#e8c16d]">Na jangada</span>}
              {snap.dangerAlert && (
                <span className="text-[#f56b5d] font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> Alerta: {snap.dangerAlert}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Mobile Compact Active Objective Line */}
        {firstActiveObj && (
          <div className="sm:hidden w-full bg-[#0b150f]/82 border border-[#8ba884]/25 rounded px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] text-[#e2ebe0]">
            <span className="truncate">{firstActiveObj.title}</span>
            {firstActiveObj.requiredCount > 1 && (
              <span className="font-mono-nums text-[#d9a441] shrink-0">
                {firstActiveObj.currentCount}/{firstActiveObj.requiredCount}
              </span>
            )}
          </div>
        )}

        {/* Desktop Top-Right Chapter & Action Bar */}
        <div className="hidden sm:flex flex-col items-end gap-2 max-w-[300px]">
          <div className="flex items-center gap-1.5 bg-[#0b150f]/86 border border-[#8ba884]/25 rounded p-1 pointer-events-auto">
            <button onClick={onOpenInventory} title="Inventário (I)" className="p-2 text-[#dfe8dc] hover:bg-[#1a2e20] rounded transition-colors cursor-pointer">
              <Backpack className="w-4 h-4" />
            </button>
            <button onClick={onOpenCrafting} title="Fabricar (C)" className="p-2 text-[#dfe8dc] hover:bg-[#1a2e20] rounded transition-colors cursor-pointer">
              <Hammer className="w-4 h-4" />
            </button>
            <button onClick={onOpenMap} title="Mapa (M)" className="p-2 text-[#dfe8dc] hover:bg-[#1a2e20] rounded transition-colors cursor-pointer">
              <MapIcon className="w-4 h-4" />
            </button>
            <button onClick={onOpenJournal} title="Diário (J)" className="p-2 text-[#dfe8dc] hover:bg-[#1a2e20] rounded transition-colors cursor-pointer">
              <BookOpen className="w-4 h-4" />
            </button>
            <button onClick={onPause} title="Pausar (Esc)" className="p-2 text-[#dfe8dc] hover:bg-[#1a2e20] rounded transition-colors cursor-pointer">
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="w-full bg-[#0b150f]/84 border border-[#8ba884]/25 rounded px-3 py-2">
            <div className="flex items-center justify-between text-[11px] text-[#d9a441] mb-1">
              <span className="font-semibold truncate">Cap. {snap.chapterId} · {snap.chapterTitle}</span>
              <span className="font-mono-nums text-[#b6c7b1] ml-2 shrink-0">{formatHour(snap.hour)}</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#9eb299] mb-1.5">
              <span className="flex items-center gap-1 truncate"><Compass className="w-3 h-3" /> {snap.location}</span>
              <span>{weatherLabel} · {doneMain}/{totalMain}</span>
            </div>
            <div className="space-y-1">
              {activeObjectives.map((obj) => (
                <div key={obj.id} className="text-[11px] text-[#e2ebe0] leading-snug flex items-center justify-between gap-2">
                  <span className={obj.secondary ? 'text-[#a3b8a0]' : ''}>
                    {obj.title}
                  </span>
                  {obj.requiredCount > 1 && (
                    <span className="font-mono-nums text-[10px] text-[#d9a441] shrink-0">
                      {obj.currentCount}/{obj.requiredCount}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Center Toast Notification */}
      {snap.toast && (
        <div className="self-center pointer-events-none">
          <div
            className={`px-4 py-2 rounded text-xs sm:text-sm font-medium border ${
              snap.toast.tone === 'warn'
                ? 'bg-[#361613]/92 border-[#d46052]/60 text-[#ffd8d3]'
                : snap.toast.tone === 'myth'
                ? 'bg-[#102924]/92 border-[#58e6bd]/50 text-[#c9ffec]'
                : snap.toast.tone === 'good'
                ? 'bg-[#132919]/92 border-[#5cb870]/50 text-[#dcf7e1]'
                : 'bg-[#0e1a12]/90 border-[#8ba884]/40 text-[#e8f0e6]'
            }`}
          >
            {snap.toast.text}
          </div>
        </div>
      )}

      {/* Bottom Area: Context Interact Prompt & Compact Equipment Hotbar */}
      <div className="flex flex-col items-center gap-2">
        {snap.activePrompt && (
          <button
            onClick={onInteract}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-2 bg-[#0d1a11]/92 border border-[#d9a441]/60 rounded text-xs sm:text-sm text-[#f4f6f0] hover:bg-[#192f20] transition-colors cursor-pointer"
          >
            <span className="font-mono-nums font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded text-xs">
              {snap.activePrompt.key}
            </span>
            <span>{snap.activePrompt.label}</span>
          </button>
        )}

        <div className="hidden sm:flex items-center gap-1.5 bg-[#0b150f]/86 border border-[#8ba884]/25 rounded px-2 py-1.5 pointer-events-auto">
          {slots.map((slot) => (
            <button
              key={slot.id}
              onClick={() => onEquip(slot.id)}
              disabled={!slot.available}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer ${
                snap.equipped === slot.id
                  ? 'bg-[#d9a441] text-[#0c140e] font-semibold'
                  : slot.available
                  ? 'text-[#dce6d9] hover:bg-[#1a2e20]'
                  : 'text-[#6c7d69] opacity-50 cursor-not-allowed'
              }`}
            >
              <span className="font-mono-nums text-[10px] opacity-75">{slot.key}</span>
              <span className="whitespace-nowrap">
                {slot.id === 'tocha' && <Flame className="w-3 h-3 inline mr-0.5" />}
                {slot.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
