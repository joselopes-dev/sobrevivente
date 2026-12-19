import {
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { formatBytes, OfflinePrepState } from '../pwa/offlineCache';

export interface InstallControlProps {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function PWAInstallButton({
  isInstallable,
  isInstalled,
  isIOS,
  isAndroid,
  onInstall,
  compact = false,
}: InstallControlProps & { compact?: boolean }) {
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <div
        className={`flex items-center justify-center gap-2 rounded border border-[#5cb870]/40 bg-[#112417]/90 text-[#9ee0aa] font-semibold whitespace-nowrap ${
          compact ? 'px-3 py-2 text-xs' : 'px-5 py-3 text-sm'
        }`}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>JOGO INSTALADO</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await onInstall();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        onClick={handleClick}
        className={`flex items-center justify-center gap-2 rounded border border-[#d9a441]/60 bg-[#17281c]/95 hover:bg-[#213827] text-[#f5dfb0] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-3 py-2 text-xs' : 'px-5 py-3.5 text-sm'
        }`}
      >
        {isIOS ? <Smartphone className="w-4 h-4 shrink-0 text-[#d9a441]" /> : <Download className="w-4 h-4 shrink-0 text-[#d9a441]" />}
        <span>INSTALAR JOGO</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#050b07]/88 safe-area-pad pointer-events-auto">
          <div className="w-full max-w-md bg-[#0d1912] border border-[#8ba884]/40 rounded p-5 text-left">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#d9a441] font-medium">
                  Instalação do Aplicativo
                </p>
                <h3 className="font-display text-lg font-bold text-[#f4f6f0] mt-0.5">
                  {isIOS ? 'Instalar no iPhone / iPad' : isAndroid ? 'Instalar no Android' : 'Instalar no Computador'}
                </h3>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                aria-label="Fechar instruções"
                className="p-1.5 text-[#c8d4c4] hover:bg-[#192d20] rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#d9e4d5] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">1</span>
                  <span>
                    Toque no botão <strong className="inline-flex items-center gap-1 text-[#f5e3ba]"><Share className="w-3.5 h-3.5" /> Compartilhar</strong> na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">2</span>
                  <span>
                    Role as opções e toque em <strong className="text-[#f5e3ba]">Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">3</span>
                  <span>
                    Confirme em <strong className="text-[#f5e3ba]">Adicionar</strong>. O jogo abrirá em tela cheia e funcionará offline.
                  </span>
                </li>
              </ol>
            ) : isAndroid ? (
              <ol className="space-y-2.5 text-sm text-[#d9e4d5] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">1</span>
                  <span>Toque no menu do navegador (três pontos no canto superior direito).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">2</span>
                  <span>Escolha <strong className="text-[#f5e3ba]">Instalar aplicativo</strong> ou <strong className="text-[#f5e3ba]">Adicionar à tela inicial</strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">3</span>
                  <span>Confirme a instalação para abrir o jogo como aplicativo offline.</span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-[#d9e4d5] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">1</span>
                  <span>No Chrome ou Edge, procure o ícone de instalação na barra de endereços ou abra o menu do navegador.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">2</span>
                  <span>Selecione <strong className="text-[#f5e3ba]">Instalar Ecos da Mata</strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-nums text-xs font-bold text-[#0b130d] bg-[#d9a441] px-1.5 py-0.5 rounded shrink-0 mt-0.5">3</span>
                  <span>Se estiver em um iframe de visualização, abra o link publicado diretamente em uma nova guia do navegador para habilitar a instalação nativa.</span>
                </li>
              </ol>
            )}

            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 text-sm font-semibold rounded bg-[#d9a441] text-[#0c140e] hover:bg-[#e8b654] transition-colors cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflinePrepScreen({
  state,
  isOnline,
  onStartOffline,
  onRetry,
}: {
  state: OfflinePrepState;
  isOnline: boolean;
  onStartOffline: () => void;
  onRetry: () => void;
}) {
  const ready = state.status === 'ready';
  const interrupted = state.status === 'interrupted' || state.status === 'error';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#060d08] safe-area-pad pointer-events-auto overflow-y-auto">
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, rgba(36, 74, 48, 0.42) 0%, rgba(8, 16, 11, 0.96) 68%)',
        }}
      />

      <div className="w-full max-w-md bg-[#0d1912]/95 border border-[#8ba884]/35 rounded p-6 sm:p-7 text-center">
        <img
          src="/pwa-192x192.png"
          alt="Ecos da Mata"
          className="w-16 h-16 mx-auto rounded-lg border border-[#d9a441]/35 mb-4"
        />

        <p className="text-[11px] uppercase tracking-[0.2em] text-[#d9a441] font-medium mb-1">
          Ecos da Mata · v{state.version}
        </p>
        <h1 className="font-display text-2xl font-bold text-[#f4f6f0] mb-2">
          PREPARANDO SUA AVENTURA
        </h1>
        <p className="text-xs sm:text-sm text-[#c4d1c0] leading-relaxed mb-5">
          {ready
            ? 'Todos os recursos essenciais dos 10 capítulos foram verificados e armazenados neste dispositivo.'
            : interrupted
            ? state.errorMessage || 'A preparação foi interrompida. Os arquivos já salvos foram preservados.'
            : 'Armazenando cenários, texturas, fontes, áudio e os 10 capítulos para você jogar mesmo sem internet.'}
        </p>

        {/* Real progress bar */}
        <div className="w-full h-2.5 bg-[#07100a] border border-[#8ba884]/30 rounded-sm overflow-hidden mb-2.5">
          <div
            className="h-full transition-all duration-200"
            style={{
              width: `${state.percent}%`,
              backgroundColor: ready ? '#57b86f' : interrupted ? '#d97b3b' : '#d9a441',
            }}
          />
        </div>

        {/* Real metrics */}
        <div className="flex items-center justify-between text-xs text-[#dce6d9] font-mono-nums mb-4">
          <span>{state.percent}%</span>
          <span>
            {state.cachedFiles} / {state.totalFiles} arquivos
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-left bg-[#09130c] border border-white/10 rounded p-3 mb-5 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#9eb299]">Pacote Offline</div>
            <div className="font-mono-nums text-[#e8f0e6] mt-0.5">
              {formatBytes(state.cachedBytes)} / {formatBytes(state.totalBytes)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#9eb299] flex items-center gap-1">
              <HardDrive className="w-3 h-3" /> Armazenamento
            </div>
            <div className="font-mono-nums text-[#e8f0e6] mt-0.5">
              {state.storageUsedBytes !== null ? formatBytes(state.storageUsedBytes) : 'Calculando...'}
            </div>
          </div>
        </div>

        {!isOnline && !ready && (
          <div className="flex items-center justify-center gap-2 text-xs text-[#f5d08a] bg-[#2a1f0f] border border-[#d9a441]/35 rounded px-3 py-2 mb-4">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Sem internet no momento. Reconecte para concluir o restante.</span>
          </div>
        )}

        {interrupted && state.missingFiles.length > 0 && (
          <div className="text-left text-[11px] text-[#e0b2a6] bg-[#241310] border border-[#d46052]/30 rounded p-2.5 mb-4 max-h-24 overflow-y-auto custom-scroll">
            <div className="font-semibold mb-1">Pendentes ({state.missingFiles.length}):</div>
            <div className="font-mono-nums break-all opacity-90">
              {state.missingFiles.slice(0, 6).join(', ')}
              {state.missingFiles.length > 6 ? ' ...' : ''}
            </div>
          </div>
        )}

        {ready ? (
          <button
            onClick={onStartOffline}
            className="w-full py-3.5 text-sm font-bold rounded bg-[#d9a441] text-[#0b130d] hover:bg-[#e8b654] transition-colors cursor-pointer tracking-wide"
          >
            JOGAR OFFLINE
          </button>
        ) : interrupted ? (
          <button
            onClick={onRetry}
            className="w-full py-3 text-sm font-semibold rounded bg-[#d9a441] text-[#0b130d] hover:bg-[#e8b654] transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>CONTINUAR PREPARAÇÃO</span>
          </button>
        ) : (
          <div className="w-full py-3 text-xs font-medium rounded bg-[#14251a] text-[#a9baa5] border border-white/10">
            Verificando e salvando recursos localmente...
          </div>
        )}
      </div>
    </div>
  );
}

export function OfflineBadge({ isOnline }: { isOnline: boolean }) {
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="fixed left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 px-3 py-1 rounded border border-[#d9a441]/55 bg-[#241a0a]/92 text-[#f5d590] text-[10px] sm:text-xs font-semibold tracking-wider uppercase pointer-events-none"
      style={{ top: 'max(0.5rem, var(--safe-top))' }}
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>MODO OFFLINE</span>
    </div>
  );
}

export function UpdateBanner({
  needRefresh,
  isUpdating,
  onUpdate,
  onDismiss,
}: {
  needRefresh: boolean;
  isUpdating: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}) {
  if (!needRefresh) return null;
  return (
    <div
      className="fixed right-3 z-50 w-[min(320px,calc(100vw-1.5rem))] bg-[#0d1912]/96 border border-[#d9a441]/55 rounded p-3.5 pointer-events-auto"
      style={{ bottom: 'max(0.75rem, var(--safe-bottom))' }}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <p className="text-xs font-semibold text-[#f4f6f0]">Nova atualização disponível</p>
          <p className="text-[11px] text-[#b7c7b2] mt-0.5 leading-snug">
            Seu progresso salvo será mantido intacto ao atualizar.
          </p>
        </div>
        <button
          onClick={onDismiss}
          aria-label="Depois"
          className="p-1 text-[#9eb299] hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <button
        onClick={onUpdate}
        disabled={isUpdating}
        className="w-full py-2 text-xs font-bold rounded bg-[#d9a441] text-[#0c140e] hover:bg-[#e8b654] disabled:opacity-60 transition-colors cursor-pointer"
      >
        {isUpdating ? 'ATUALIZANDO...' : 'ATUALIZAR AGORA'}
      </button>
    </div>
  );
}
