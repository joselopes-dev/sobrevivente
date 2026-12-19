import { Check, Lock, RefreshCw, X } from 'lucide-react';
import { CHAPTERS, DOCUMENTS, ITEMS, RECIPES } from '../game/data';
import { GameSettings, HudSnapshot, ItemId } from '../game/types';
import { formatBytes, OfflinePrepState } from '../pwa/offlineCache';
import { InstallControlProps, PWAInstallButton } from './PWAUI';

export type ActiveModal = 'none' | 'inventory' | 'crafting' | 'map' | 'journal' | 'chapters' | 'settings';

function ModalFrame({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060d08]/82 safe-area-pad pointer-events-auto">
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col bg-[#0d1912] border border-[#8ba884]/35 rounded overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f2f5ef]">{title}</h2>
            {subtitle && <p className="text-xs text-[#9eb299] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 text-[#c8d4c4] hover:bg-[#192d20] rounded transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto custom-scroll flex-1">{children}</div>
      </div>
    </div>
  );
}

export function InventoryModal({
  snap,
  onUse,
  onUpgradeSkill,
  onClose,
}: {
  snap: HudSnapshot;
  onUse: (id: ItemId) => void;
  onUpgradeSkill: (s: 'resistencia' | 'percepcao' | 'agilidade' | 'sobrevivencia') => void;
  onClose: () => void;
}) {
  const entries = (Object.entries(snap.inventory) as [ItemId, number][]).filter(([, q]) => q > 0);
  const skills: { id: 'resistencia' | 'percepcao' | 'agilidade' | 'sobrevivencia'; label: string; desc: string }[] = [
    { id: 'resistencia', label: 'Resistência', desc: 'Reduz gasto de energia, fome e sede.' },
    { id: 'percepcao', label: 'Percepção', desc: 'Melhora leitura de perigos e recursos.' },
    { id: 'agilidade', label: 'Agilidade', desc: 'Aumenta velocidade de deslocamento.' },
    { id: 'sobrevivencia', label: 'Sobrevivência', desc: 'Maior eficiência com ervas e fogueiras.' },
  ];

  return (
    <ModalFrame
      title="Inventário e Habilidades"
      subtitle={`Capacidade: ${snap.usedSlots} / ${snap.maxSlots} espaços · ${snap.skills.xp}/180 XP`}
      onClose={onClose}
    >
      {entries.length === 0 ? (
        <p className="text-sm text-[#9eb299] py-6 text-center">Mochila vazia. Explore a mata para coletar recursos.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-7">
          {entries.map(([id, qty]) => {
            const def = ITEMS[id];
            if (!def) return null;
            return (
              <div key={id} className="flex items-start justify-between gap-3 p-3 bg-[#122218] border border-white/10 rounded">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: def.color }} />
                    <span className="text-sm font-semibold text-[#edf2eb] truncate">{def.name}</span>
                    <span className="font-mono-nums text-xs text-[#d9a441]">×{qty}</span>
                  </div>
                  <p className="text-xs text-[#a4b89f] mt-1 leading-snug">{def.description}</p>
                </div>
                {(def.usable || def.equippable) && (
                  <button
                    onClick={() => onUse(id)}
                    className="shrink-0 px-3 py-1.5 text-xs font-semibold bg-[#d9a441] text-[#0c140e] rounded hover:bg-[#e8b654] cursor-pointer"
                  >
                    {def.equippable ? (snap.equipped === def.equippable ? 'Em uso' : 'Equipar') : 'Usar'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="border-t border-white/10 pt-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-base font-semibold text-[#f0f4ee]">Evolução do Sobrevivente</h3>
          <span className="text-xs text-[#d9a441] tabular-nums">
            Pontos disponíveis: {snap.skills.skillPoints}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {skills.map((sk) => (
            <div key={sk.id} className="flex items-center justify-between gap-3 p-3 bg-[#101e16] border border-white/10 rounded">
              <div>
                <div className="text-sm font-medium text-[#e9f0e7]">
                  {sk.label} <span className="font-mono-nums text-xs text-[#d9a441] ml-1">Nv. {snap.skills[sk.id]}</span>
                </div>
                <p className="text-xs text-[#9cb098] mt-0.5">{sk.desc}</p>
              </div>
              <button
                onClick={() => onUpgradeSkill(sk.id)}
                disabled={snap.skills.skillPoints <= 0 || snap.skills[sk.id] >= 10}
                className="px-2.5 py-1 text-xs font-semibold rounded bg-[#233d2b] text-[#e5efe2] hover:bg-[#2f523a] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                +1
              </button>
            </div>
          ))}
        </div>
      </div>
    </ModalFrame>
  );
}

export function CraftingModal({
  snap,
  onCraft,
  onClose,
}: {
  snap: HudSnapshot;
  onCraft: (recipeId: string) => void;
  onClose: () => void;
}) {
  return (
    <ModalFrame
      title="Fabricação de Equipamentos"
      subtitle="Receitas que utilizam recursos coletados na Amazônia"
      onClose={onClose}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {RECIPES.map((r) => {
          const canCraft = r.ingredients.every((i) => (snap.inventory[i.item] || 0) >= i.qty);
          return (
            <div key={r.id} className="p-3.5 bg-[#122218] border border-white/10 rounded flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#f0f4ee]">{r.name}</h3>
                  <span className="text-[10px] uppercase tracking-wider text-[#9eb299]">{r.category}</span>
                </div>
                <p className="text-xs text-[#a4b89f] mt-1">{r.description}</p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2.5 text-xs">
                  {r.ingredients.map((ing) => {
                    const have = snap.inventory[ing.item] || 0;
                    const ok = have >= ing.qty;
                    return (
                      <span key={ing.item} className={ok ? 'text-[#7cd691]' : 'text-[#e08b7e]'}>
                        {ITEMS[ing.item].name}: <span className="font-mono-nums">{have}/{ing.qty}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
              <button
                onClick={() => onCraft(r.id)}
                disabled={!canCraft}
                className="w-full py-2 text-xs font-semibold rounded transition-colors bg-[#d9a441] text-[#0b130d] hover:bg-[#e8b654] disabled:bg-[#1a2b20] disabled:text-[#7c8f79] cursor-pointer disabled:cursor-not-allowed"
              >
                {canCraft ? (r.placeInWorld ? 'Construir no local' : 'Fabricar') : 'Materiais insuficientes'}
              </button>
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
}

export function MapModal({ snap, onClose }: { snap: HudSnapshot; onClose: () => void }) {
  const R = snap.worldRadius;
  const toPct = (v: number) => `${Math.max(4, Math.min(96, ((v + R) / (R * 2)) * 100))}%`;

  return (
    <ModalFrame title="Mapa da Região" subtitle={`Cap. ${snap.chapterId} · ${snap.location}`} onClose={onClose}>
      <div className="flex flex-col md:flex-row gap-5 items-center">
        <div className="relative w-full max-w-[360px] aspect-square bg-[#162b1c] border border-[#8ba884]/35 rounded overflow-hidden shrink-0">
          {/* River band */}
          {snap.riverConfig.enabled && (
            <div
              className="absolute bg-[#225a66]/80"
              style={
                snap.riverConfig.direction === 'z'
                  ? {
                      top: 0,
                      bottom: 0,
                      left: `calc(${toPct(snap.riverConfig.centerX)} - ${(snap.riverConfig.width / (R * 2)) * 50}%)`,
                      width: `${(snap.riverConfig.width / (R * 2)) * 100}%`,
                    }
                  : {
                      left: 0,
                      right: 0,
                      top: `calc(${toPct(snap.riverConfig.centerX)} - ${(snap.riverConfig.width / (R * 2)) * 50}%)`,
                      height: `${(snap.riverConfig.width / (R * 2)) * 100}%`,
                    }
              }
            />
          )}

          {/* World entities */}
          {snap.minimapEntities.map((ent, idx) => {
            const color =
              ent.kind === 'objective'
                ? '#f0b954'
                : ent.kind === 'danger'
                ? '#e05348'
                : ent.kind === 'campfire'
                ? '#ff8f3a'
                : ent.kind === 'shelter'
                ? '#78d4a1'
                : ent.kind === 'npc'
                ? '#e8d778'
                : '#7ab396';
            const size = ent.kind === 'objective' ? 10 : ent.kind === 'landmark' ? 9 : 6;
            return (
              <div
                key={idx}
                title={ent.label || ent.kind}
                className="absolute rounded-full -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: toPct(ent.x),
                  top: toPct(ent.z),
                  width: size,
                  height: size,
                  backgroundColor: color,
                }}
              />
            );
          })}

          {/* Player marker */}
          <div
            className="absolute w-3.5 h-3.5 rounded-full bg-white border-2 border-[#0b130d] -translate-x-1/2 -translate-y-1/2"
            style={{ left: toPct(snap.playerPos.x), top: toPct(snap.playerPos.z) }}
            title="Você"
          />
          <span className="absolute top-2 left-1/2 -translate-x-1/2 text-[10px] font-mono-nums text-[#c4d4be]">N</span>
        </div>

        <div className="space-y-3 text-xs text-[#c7d6c4] w-full">
          <p className="text-sm font-semibold text-[#f0f4ee]">Legenda</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-white inline-block" /> Você</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#f0b954] inline-block" /> Objetivo</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#e05348] inline-block" /> Predador</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#7ab396] inline-block" /> Recursos</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#ff8f3a] inline-block" /> Fogueira</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#78d4a1] inline-block" /> Abrigo</div>
          </div>
          <div className="pt-3 border-t border-white/10 font-mono-nums text-[#9eb299]">
            Posição: X {snap.playerPos.x.toFixed(0)} · Z {snap.playerPos.z.toFixed(0)}
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

export function JournalModal({ snap, onClose }: { snap: HudSnapshot; onClose: () => void }) {
  const docs = snap.discoveredDocs.map((id) => DOCUMENTS[id]).filter(Boolean);
  return (
    <ModalFrame title="Diário de Missões e Relatos" subtitle={`Cap. ${snap.chapterId} · ${snap.chapterTitle}`} onClose={onClose}>
      <h3 className="font-display text-sm font-semibold text-[#d9a441] mb-3">Objetivos do Capítulo</h3>
      <div className="space-y-2.5 mb-7">
        {snap.objectives.map((o) => (
          <div key={o.id} className="p-3 bg-[#122218] border border-white/10 rounded flex items-start gap-3">
            <div
              className={`w-5 h-5 rounded-sm flex items-center justify-center shrink-0 mt-0.5 border ${
                o.completed ? 'bg-[#3e8f56] border-[#5cc479] text-white' : 'border-[#8ba884]/40'
              }`}
            >
              {o.completed && <Check className="w-3.5 h-3.5" />}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-sm font-medium ${o.completed ? 'line-through text-[#8ba087]' : 'text-[#edf2eb]'}`}>
                  {o.title}
                </span>
                <span className="font-mono-nums text-xs text-[#d9a441]">
                  {o.currentCount}/{o.requiredCount}
                </span>
              </div>
              <p className="text-xs text-[#9eb299] mt-0.5">{o.description}</p>
            </div>
          </div>
        ))}
      </div>

      <h3 className="font-display text-sm font-semibold text-[#d9a441] mb-3">Documentos, Gravações e Lendas ({docs.length})</h3>
      {docs.length === 0 ? (
        <p className="text-xs text-[#9eb299]">Nenhum documento encontrado ainda. Procure pranchetas, gravadores e marcas na mata.</p>
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => (
            <div key={doc.id} className="p-3.5 bg-[#101e16] border border-white/10 rounded">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-sm font-semibold text-[#f0f4ee]">{doc.title}</span>
                <span className="text-[10px] uppercase text-[#a4b89f]">{doc.type} · Cap. {doc.chapter}</span>
              </div>
              <p className="text-xs text-[#c8d4c4] leading-relaxed">{doc.text}</p>
              <p className="text-[11px] text-[#8fa58c] mt-1.5">— {doc.author}</p>
            </div>
          ))}
        </div>
      )}
    </ModalFrame>
  );
}

export function ChapterSelectModal({
  unlockedChapter,
  completedChapters,
  onSelect,
  onClose,
}: {
  unlockedChapter: number;
  completedChapters: number[];
  onSelect: (id: number) => void;
  onClose: () => void;
}) {
  return (
    <ModalFrame title="Seleção de Capítulos" subtitle="Campanha completa com 10 fases pela Amazônia" onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CHAPTERS.map((ch) => {
          const unlocked = ch.id <= unlockedChapter;
          const completed = completedChapters.includes(ch.id);
          return (
            <button
              key={ch.id}
              onClick={() => unlocked && onSelect(ch.id)}
              disabled={!unlocked}
              className={`text-left p-3.5 rounded border transition-colors ${
                unlocked
                  ? 'bg-[#122218] border-[#8ba884]/35 hover:border-[#d9a441] cursor-pointer'
                  : 'bg-[#0b130e] border-white/5 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono-nums text-xs text-[#d9a441]">Capítulo {ch.id}</span>
                {completed ? (
                  <span className="text-[11px] text-[#7cd691] flex items-center gap-1"><Check className="w-3 h-3" /> Concluído</span>
                ) : !unlocked ? (
                  <Lock className="w-3.5 h-3.5 text-[#7d8e7b]" />
                ) : null}
              </div>
              <div className="font-display text-base font-semibold text-[#f0f4ee]">{ch.title}</div>
              <div className="text-xs text-[#9eb299] mt-0.5">{ch.location}</div>
            </button>
          );
        })}
      </div>
    </ModalFrame>
  );
}

export function SettingsModal({
  settings,
  onUpdate,
  onClose,
  installProps,
  offlineState,
  isOnline,
  onVerifyOffline,
}: {
  settings: GameSettings;
  onUpdate: (p: Partial<GameSettings>) => void;
  onClose: () => void;
  installProps?: InstallControlProps;
  offlineState?: OfflinePrepState | null;
  isOnline?: boolean;
  onVerifyOffline?: () => void;
}) {
  return (
    <ModalFrame title="Configurações" subtitle="Ajustes de áudio, controles, qualidade gráfica e modo offline" onClose={onClose}>
      <div className="space-y-5 text-sm text-[#e1ece0]">
        <label className="flex items-center justify-between gap-4">
          <span>Áudio geral</span>
          <input
            type="checkbox"
            checked={settings.audioEnabled}
            onChange={(e) => onUpdate({ audioEnabled: e.target.checked })}
            className="w-4 h-4 accent-[#d9a441]"
          />
        </label>

        <label className="block">
          <div className="flex justify-between text-xs mb-1">
            <span>Volume da trilha sonora</span>
            <span className="font-mono-nums">{Math.round(settings.musicVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) })}
            className="w-full accent-[#d9a441]"
          />
        </label>

        <label className="block">
          <div className="flex justify-between text-xs mb-1">
            <span>Volume dos efeitos e mata</span>
            <span className="font-mono-nums">{Math.round(settings.sfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) })}
            className="w-full accent-[#d9a441]"
          />
        </label>

        <label className="block">
          <div className="flex justify-between text-xs mb-1">
            <span>Sensibilidade da câmera</span>
            <span className="font-mono-nums">{settings.mouseSensitivity.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.1}
            value={settings.mouseSensitivity}
            onChange={(e) => onUpdate({ mouseSensitivity: Number(e.target.value) })}
            className="w-full accent-[#d9a441]"
          />
        </label>

        <div className="flex items-center justify-between gap-4">
          <span>Qualidade gráfica</span>
          <div className="flex gap-1.5">
            {(['leve', 'media', 'alta'] as const).map((q) => (
              <button
                key={q}
                onClick={() => onUpdate({ graphicsQuality: q })}
                className={`px-3 py-1 text-xs rounded capitalize cursor-pointer ${
                  settings.graphicsQuality === q ? 'bg-[#d9a441] text-[#0c140e] font-semibold' : 'bg-[#17291e] text-[#cbd8c7]'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span>Controles de celular</span>
          <div className="flex gap-1.5">
            {(['auto', 'sempre', 'nunca'] as const).map((m) => (
              <button
                key={m}
                onClick={() => onUpdate({ showMobileControls: m })}
                className={`px-3 py-1 text-xs rounded capitalize cursor-pointer ${
                  settings.showMobileControls === m ? 'bg-[#d9a441] text-[#0c140e] font-semibold' : 'bg-[#17291e] text-[#cbd8c7]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {(installProps || offlineState) && (
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-sm font-semibold text-[#f4f6f0]">Aplicativo e Modo Offline</h3>
                {offlineState && (
                  <p className="text-xs text-[#9eb299] mt-0.5 font-mono-nums">
                    v{offlineState.version} · {offlineState.cachedFiles}/{offlineState.totalFiles} arquivos ({formatBytes(offlineState.cachedBytes)}) ·{' '}
                    <span className={isOnline ? 'text-[#84d195]' : 'text-[#f0c775]'}>
                      {isOnline ? 'Online' : 'Modo Offline'}
                    </span>
                  </p>
                )}
              </div>
              {installProps && <PWAInstallButton {...installProps} compact />}
            </div>
            {onVerifyOffline && (
              <button
                onClick={onVerifyOffline}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium rounded bg-[#15281c] text-[#dce6d9] border border-white/10 hover:bg-[#1e3727] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Verificar recursos offline</span>
              </button>
            )}
          </div>
        )}
      </div>
    </ModalFrame>
  );
}
