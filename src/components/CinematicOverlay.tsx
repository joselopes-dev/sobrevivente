import { ArrowRight, RotateCcw, Trophy } from 'lucide-react';
import { CHAPTERS } from '../game/data';
import { HudSnapshot } from '../game/types';

const BACKDROP_CRASH = '/src/assets/images/amazon_crash_backdrop_1797698848852.jpg';
const BACKDROP_RESCUE = '/src/assets/images/amazon_rescue_dawn_1797698849583.jpg';
const BACKDROP_MYTH = '/src/assets/images/amazon_myth_twilight_1797698850010.jpg';

interface CinematicOverlayProps {
  snap: HudSnapshot;
  onAdvanceDialogue: () => void;
  onRetry: () => void;
  onNextChapter: () => void;
  onReturnMenu: () => void;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function CinematicOverlay({
  snap,
  onAdvanceDialogue,
  onRetry,
  onNextChapter,
  onReturnMenu,
}: CinematicOverlayProps) {
  const chapter = CHAPTERS.find((c) => c.id === snap.chapterId) || CHAPTERS[0];

  // Chapter Intro Letterbox
  if (snap.screen === 'intro' && snap.activeDialogue) {
    const bg = snap.chapterId === 5 || snap.chapterId === 8 ? BACKDROP_MYTH : BACKDROP_CRASH;
    return (
      <div className="absolute inset-0 z-30 flex flex-col justify-between bg-[#060d09]/70 pointer-events-auto">
        <img
          src={bg}
          alt={chapter.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 -z-10"
        />
        <div className="h-14 bg-[#050a07] flex items-center justify-between px-6 sm:px-10 border-b border-[#8ba884]/20">
          <span className="text-xs tracking-[0.2em] uppercase text-[#d9a441]">Capítulo {chapter.id} de 10</span>
          <span className="text-xs text-[#b5c7b0]">{chapter.location}</span>
        </div>

        <div className="max-w-2xl mx-auto px-6 text-center">
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#f4f6f0] mb-3">{chapter.title}</h2>
          <p className="text-sm sm:text-base text-[#d2dfd0] leading-relaxed mb-8">{snap.activeDialogue.text}</p>
          <button
            onClick={onAdvanceDialogue}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0b130d] bg-[#d9a441] hover:bg-[#e8b654] rounded transition-colors cursor-pointer"
          >
            <span>{snap.activeDialogue.index + 1 < snap.activeDialogue.total ? 'Continuar' : 'Iniciar Capítulo'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="h-14 bg-[#050a07] flex items-center justify-center text-xs text-[#8fa58c] border-t border-[#8ba884]/20">
          {snap.activeDialogue.index + 1} / {snap.activeDialogue.total} · Pressione Espaço ou Enter para avançar
        </div>
      </div>
    );
  }

  // In-game dialogue / document / legend popup bar
  if (snap.screen === 'playing' && snap.activeDialogue) {
    const isMyth = snap.activeDialogue.kind === 'lenda';
    return (
      <div className="absolute inset-x-0 bottom-6 z-30 flex justify-center px-4 pointer-events-auto">
        <div
          className={`w-full max-w-2xl rounded border p-5 ${
            isMyth ? 'bg-[#0b1f1c]/95 border-[#58e6bd]/50' : 'bg-[#0a140e]/95 border-[#d9a441]/45'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`font-display text-sm sm:text-base font-semibold ${isMyth ? 'text-[#73f2ca]' : 'text-[#d9a441]'}`}>
              {snap.activeDialogue.speaker}
            </span>
            <span className="text-[11px] text-[#9eb299] capitalize">{snap.activeDialogue.kind}</span>
          </div>
          <p className="text-sm text-[#edf2eb] leading-relaxed mb-4">{snap.activeDialogue.text}</p>
          <div className="flex justify-end">
            <button
              onClick={onAdvanceDialogue}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0b130d] bg-[#d9a441] hover:bg-[#e8b654] rounded transition-colors cursor-pointer"
            >
              <span>{snap.activeDialogue.index + 1 < snap.activeDialogue.total ? 'Próximo' : 'Fechar'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Death Screen
  if (snap.screen === 'dead') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#120606]/88 p-6 pointer-events-auto">
        <div className="max-w-md w-full bg-[#170b0b] border border-[#b5453b]/50 rounded p-7 text-center">
          <h2 className="font-display text-3xl font-bold text-[#f2dad6] mb-2">Você não resistiu</h2>
          <p className="text-sm text-[#d9b2ab] mb-6">{snap.deathReason || 'Os perigos da floresta superaram suas forças.'}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={onRetry}
              className="flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#d9a441] text-[#0c140e] rounded hover:bg-[#e8b654] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Tentar novamente
            </button>
            <button
              onClick={onReturnMenu}
              className="px-5 py-2.5 text-sm font-medium bg-[#291717] text-[#e8d5d1] border border-white/15 rounded hover:bg-[#382121] cursor-pointer"
            >
              Menu Principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Chapter Complete
  if (snap.screen === 'chapter_complete') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#07110b]/88 p-6 pointer-events-auto">
        <div className="max-w-lg w-full bg-[#0d1c13] border border-[#d9a441]/45 rounded p-7 text-center">
          <p className="text-xs tracking-[0.2em] uppercase text-[#d9a441] mb-2">Capítulo {chapter.id} Concluído</p>
          <h2 className="font-display text-3xl font-bold text-[#f4f6f0] mb-3">{chapter.title}</h2>
          <p className="text-sm text-[#c9d9c6] leading-relaxed mb-6">{chapter.outroNarration}</p>
          <div className="flex items-center justify-center gap-6 text-xs text-[#b5c7b0] mb-6 tabular-nums">
            <span>Tempo: {formatSeconds(snap.chapterElapsed)}</span>
            <span>·</span>
            <span>Experiência: +{chapter.rewardXp} XP</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={onNextChapter}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold bg-[#d9a441] text-[#0c140e] rounded hover:bg-[#e8b654] cursor-pointer"
            >
              <span>Próximo Capítulo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onReturnMenu}
              className="px-5 py-3 text-sm font-medium bg-[#15291c] text-[#e1ece0] border border-[#8ba884]/30 rounded hover:bg-[#1e3827] cursor-pointer"
            >
              Menu Principal
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Final Victory & Credits Screen
  if (snap.screen === 'victory') {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f0b]/92 p-4 sm:p-8 pointer-events-auto overflow-y-auto">
        <img
          src={BACKDROP_RESCUE}
          alt="Resgate ao amanhecer na Amazônia"
          referrerPolicy="no-referrer"
          className="fixed inset-0 w-full h-full object-cover opacity-40 -z-10"
        />
        <div className="max-w-2xl w-full bg-[#09150f]/90 border border-[#d9a441]/55 rounded p-7 sm:p-9 text-center">
          <Trophy className="w-10 h-10 text-[#d9a441] mx-auto mb-3" />
          <p className="text-xs tracking-[0.22em] uppercase text-[#d9a441] mb-2">Final da Campanha · Resgate Concluído</p>
          <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#f4f6f0] mb-4">De Volta para Casa</h2>
          <p className="text-sm sm:text-base text-[#d2dfd0] leading-relaxed mb-6">
            O helicóptero de resgate pousa suavemente ao lado do trapiche enquanto os moradores de São Francisco acenam sob o sol dourado. Você enfrentou a queda, os rios, os predadores e as lendas da floresta — e sobreviveu.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-[#c7d6c4] mb-7 tabular-nums border-y border-white/10 py-3">
            <span>Capítulos concluídos: {snap.completedChapters.length}/10</span>
            <span>Tempo total: {formatSeconds(snap.totalPlaySeconds)}</span>
            <span>Documentos encontrados: {snap.discoveredDocs.length}</span>
          </div>
          <p className="text-xs text-[#9cb29a] mb-6">
            Ecos da Mata — O Sobrevivente · Uma jornada pela Floresta Amazônica brasileira
          </p>
          <button
            onClick={onReturnMenu}
            className="px-6 py-3 text-sm font-semibold bg-[#d9a441] text-[#0b130d] rounded hover:bg-[#e8b654] cursor-pointer"
          >
            Voltar ao Menu Principal
          </button>
        </div>
      </div>
    );
  }

  return null;
}
