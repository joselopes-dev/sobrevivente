import { BookOpen, Compass, Play, RotateCcw, Settings } from 'lucide-react';
import { CHAPTERS } from '../game/data';
import { InstallControlProps, PWAInstallButton } from './PWAUI';

interface MainMenuProps {
  hasSave: boolean;
  currentChapter: number;
  unlockedChapter: number;
  completedCount: number;
  appVersion: string;
  installProps: InstallControlProps;
  onContinue: () => void;
  onNewGame: () => void;
  onOpenChapters: () => void;
  onOpenSettings: () => void;
}

export function MainMenu({
  hasSave,
  currentChapter,
  unlockedChapter,
  completedCount,
  appVersion,
  installProps,
  onContinue,
  onNewGame,
  onOpenChapters,
  onOpenSettings,
}: MainMenuProps) {
  const ch = CHAPTERS.find((c) => c.id === currentChapter) || CHAPTERS[0];

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col justify-between overflow-y-auto pointer-events-auto"
      style={{
        paddingTop: 'var(--safe-top)',
        paddingBottom: 'var(--safe-bottom)',
        paddingLeft: 'var(--safe-left)',
        paddingRight: 'var(--safe-right)',
      }}
    >
      {/* Measured scrim keeping the live 3D jungle scene visible through the center-right */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(6,13,9,0.92) 0%, rgba(7,15,10,0.68) 44%, rgba(6,13,9,0.22) 100%), linear-gradient(180deg, rgba(6,13,9,0.55) 0%, rgba(6,13,9,0.08) 45%, rgba(6,13,9,0.82) 100%)',
        }}
      />

      {/* Top row: subtle chapter info */}
      <header className="flex items-center justify-between gap-3 px-4 sm:px-10 pt-4 sm:pt-8">
        <div className="text-[10px] sm:text-xs tracking-[0.16em] sm:tracking-[0.22em] text-[#c8d4c4]/85 uppercase font-medium truncate">
          Amazônia Brasileira · 10 Capítulos · v{appVersion}
        </div>
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-medium text-[#e5ece2] bg-[#101c14]/85 border border-[#8ba884]/30 rounded hover:bg-[#1a2c20] transition-colors cursor-pointer shrink-0"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Configurações</span>
        </button>
      </header>

      {/* Main Title & Actions */}
      <div className="px-5 sm:px-12 py-6 sm:pb-10 max-w-2xl">
        <p className="text-[11px] sm:text-sm tracking-[0.18em] text-[#d9a441] uppercase mb-2 sm:mb-3 font-medium">
          Sobrevivência &amp; Aventura 3D
        </p>
        <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#f4f6f0] leading-[1.06] mb-2 sm:mb-3">
          Ecos da Mata
        </h1>
        <p className="font-display text-base sm:text-2xl text-[#cbd8c7] tracking-[0.06em] mb-4 sm:mb-5">
          O Sobrevivente
        </p>
        <p className="text-sm sm:text-base text-[#c4d1c0]/90 leading-relaxed max-w-md mb-6 sm:mb-8">
          Único sobrevivente de um desastre aéreo na Amazônia. Enfrente a mata, construa seu abrigo, desvende lendas antigas e encontre o caminho de volta para casa.
        </p>

        <div className="flex flex-col sm:flex-row flex-wrap gap-3 mb-6">
          {hasSave && (
            <button
              onClick={onContinue}
              className="flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-[#0b130d] bg-[#d9a441] hover:bg-[#e8b654] rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Continuar (Cap. {currentChapter})</span>
            </button>
          )}
          <button
            onClick={onNewGame}
            className={`flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
              hasSave
                ? 'text-[#f0f4ee] bg-[#132218]/90 hover:bg-[#1c3223] border border-[#8ba884]/40'
                : 'text-[#0b130d] bg-[#d9a441] hover:bg-[#e8b654]'
            }`}
          >
            {hasSave ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            <span>Novo Jogo</span>
          </button>
          <PWAInstallButton {...installProps} />
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs sm:text-sm text-[#cbd8c7]">
          <button
            onClick={onOpenChapters}
            className="flex items-center gap-2 hover:text-[#d9a441] transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Capítulos ({unlockedChapter}/10)</span>
          </button>
          <span aria-hidden="true" className="text-[#8ba884]/40">·</span>
          <span className="flex items-center gap-1.5 text-[#a9baa5]">
            <Compass className="w-3.5 h-3.5" />
            <span>{ch.title}</span>
          </span>
          {completedCount > 0 && (
            <>
              <span aria-hidden="true" className="text-[#8ba884]/40">·</span>
              <span className="tabular-nums text-[#a9baa5]">{completedCount} concluídos</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom compact controls strip */}
      <footer className="flex flex-wrap items-center justify-between gap-3 px-6 sm:px-10 py-4 text-[11px] sm:text-xs text-[#9cb098] border-t border-[#8ba884]/15 bg-[#070e09]/70">
        <span>PC: WASD mover · Mouse girar câmera · Espaço pular · Shift correr · E interagir · F usar · I inventário · C fabricar</span>
        <span>Celular: joystick e botões na tela</span>
      </footer>
    </div>
  );
}
