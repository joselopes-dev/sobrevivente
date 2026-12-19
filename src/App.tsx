import { useCallback, useEffect, useRef, useState } from 'react';
import { CinematicOverlay } from './components/CinematicOverlay';
import { GameHUD } from './components/GameHUD';
import {
  ActiveModal,
  ChapterSelectModal,
  CraftingModal,
  InventoryModal,
  JournalModal,
  MapModal,
  SettingsModal,
} from './components/GameModals';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import { InstallControlProps, OfflineBadge, OfflinePrepScreen, UpdateBanner } from './components/PWAUI';
import { AmazonGameEngine } from './game/engine';
import { DEFAULT_SETTINGS, loadSave, restoreSaveFromBackupStore } from './game/persistence';
import { GameSettings, HudSnapshot } from './game/types';
import {
  APP_VERSION,
  checkOfflineReadiness,
  OfflinePrepState,
  prepareOfflineAssets,
} from './pwa/offlineCache';
import { useOnlineStatus, usePWAInstall, usePWAUpdate } from './pwa/usePWA';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<AmazonGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModal>('none');
  const [hasSave, setHasSave] = useState<boolean>(() => Boolean(loadSave()));
  const [settings, setSettings] = useState<GameSettings>(() => loadSave()?.settings || DEFAULT_SETTINGS);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  // PWA & Offline state
  const isOnline = useOnlineStatus();
  const pwaInstall = usePWAInstall();
  const pwaUpdate = usePWAUpdate();
  const [offlineState, setOfflineState] = useState<OfflinePrepState | null>(null);
  const [showPrepScreen, setShowPrepScreen] = useState(false);

  const runOfflinePrep = useCallback(async (forceShow = false) => {
    const checked = await checkOfflineReadiness();
    setOfflineState(checked);

    if (checked.status === 'ready') {
      if (forceShow) {
        setShowPrepScreen(true);
      } else {
        setShowPrepScreen(false);
      }
      return;
    }

    // Show preparation screen when first run or when essential files are missing
    setShowPrepScreen(true);
    if (navigator.onLine) {
      const result = await prepareOfflineAssets((progress) => {
        setOfflineState(progress);
      });
      setOfflineState(result);
    }
  }, []);

  // Attempt IndexedDB save recovery & verify offline cache on startup
  useEffect(() => {
    void (async () => {
      const recovered = await restoreSaveFromBackupStore();
      if (recovered) {
        setHasSave(true);
        setSettings(recovered.settings);
      }
      await runOfflinePrep(false);
    })();
  }, [runOfflinePrep]);

  // If connection returns while preparation screen is waiting for missing assets, resume automatically
  useEffect(() => {
    if (
      isOnline &&
      showPrepScreen &&
      offlineState &&
      offlineState.status === 'interrupted' &&
      offlineState.missingFiles.length > 0
    ) {
      void prepareOfflineAssets((progress) => {
        setOfflineState(progress);
      });
    }
  }, [isOnline, showPrepScreen, offlineState]);

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);
    const onResize = () => {
      setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Initialize Three.js game engine once inside isolated container
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new AmazonGameEngine(mountRef.current, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync modal & prep screen state with engine so simulation & keys pause cleanly
  useEffect(() => {
    engineRef.current?.setModalOpen(modal !== 'none' || showPrepScreen);
  }, [modal, showPrepScreen]);

  // Close any open modal during Chapter 10 rescue cutscene and refresh save indicator on menu
  useEffect(() => {
    if (snap?.rescueProgress && snap.rescueProgress > 0 && modal !== 'none') {
      setModal('none');
    }
    if (snap?.screen === 'menu') {
      setHasSave(Boolean(loadSave()));
    }
  }, [snap?.rescueProgress, snap?.screen, modal]);

  // Keyboard shortcuts for UI panels & pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!engineRef.current || !snap) return;
      if (showPrepScreen) return;
      if (snap.rescueProgress > 0) return;
      if (e.code === 'Escape') {
        if (modal !== 'none') {
          setModal('none');
        } else if (snap.screen === 'playing' || snap.screen === 'paused') {
          engineRef.current.togglePause();
        }
        return;
      }
      if (snap.screen !== 'playing' || snap.activeDialogue) return;
      if (e.code === 'KeyI') setModal((m) => (m === 'inventory' ? 'none' : 'inventory'));
      if (e.code === 'KeyC') setModal((m) => (m === 'crafting' ? 'none' : 'crafting'));
      if (e.code === 'KeyM') setModal((m) => (m === 'map' ? 'none' : 'map'));
      if (e.code === 'KeyJ') setModal((m) => (m === 'journal' ? 'none' : 'journal'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap, modal, showPrepScreen]);

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    const next = { ...settings, ...partial };
    setSettings(next);
    engineRef.current?.updateSettings(partial);
  };

  const installProps: InstallControlProps = {
    isInstallable: pwaInstall.isInstallable,
    isInstalled: pwaInstall.isInstalled,
    isIOS: pwaInstall.isIOS,
    isAndroid: pwaInstall.isAndroid,
    onInstall: pwaInstall.install,
  };

  const showMobile =
    !showPrepScreen &&
    snap?.screen === 'playing' &&
    modal === 'none' &&
    !snap.activeDialogue &&
    (settings.showMobileControls === 'sempre' || (settings.showMobileControls === 'auto' && isTouchDevice));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#08100b]">
      {/* Dedicated WebGL canvas mount container (never torn down by React HUD updates) */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Offline Status Badge */}
      <OfflineBadge isOnline={isOnline} />

      {/* First-Run / Verification Offline Preparation Screen */}
      {showPrepScreen && offlineState && (
        <OfflinePrepScreen
          state={offlineState}
          isOnline={isOnline}
          onStartOffline={() => setShowPrepScreen(false)}
          onRetry={() => {
            void prepareOfflineAssets((progress) => {
              setOfflineState(progress);
            });
          }}
        />
      )}

      {/* Main Menu */}
      {!showPrepScreen && snap?.screen === 'menu' && (
        <MainMenu
          hasSave={hasSave}
          currentChapter={snap.chapterId}
          unlockedChapter={snap.unlockedChapter}
          completedCount={snap.completedChapters.length}
          appVersion={APP_VERSION}
          installProps={installProps}
          onContinue={() => {
            setModal('none');
            engineRef.current?.continueGame();
          }}
          onNewGame={() => {
            setModal('none');
            setHasSave(true);
            engineRef.current?.startNewGame();
          }}
          onOpenChapters={() => setModal('chapters')}
          onOpenSettings={() => setModal('settings')}
        />
      )}

      {/* Active Gameplay HUD */}
      {!showPrepScreen && snap?.screen === 'playing' && modal === 'none' && (
        <GameHUD
          snap={snap}
          onOpenInventory={() => setModal('inventory')}
          onOpenCrafting={() => setModal('crafting')}
          onOpenMap={() => setModal('map')}
          onOpenJournal={() => setModal('journal')}
          onPause={() => engineRef.current?.togglePause(true)}
          onEquip={(eq) => engineRef.current?.equipItem(eq)}
          onInteract={() => engineRef.current?.triggerInteract()}
        />
      )}

      {/* Adaptive Touch Controls */}
      {snap && (
        <MobileControls
          visible={Boolean(showMobile)}
          onMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
          onLook={(dx, dy) => engineRef.current?.rotateCamera(dx * 2.2, dy * 2.2)}
          onJump={() => engineRef.current?.triggerJump()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onAttack={() => engineRef.current?.triggerUseEquipment()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onSprint={(active) => engineRef.current?.setMobileSprint(active)}
          isCrouching={snap.isCrouching}
        />
      )}

      {/* Pause Menu */}
      {!showPrepScreen && snap?.screen === 'paused' && modal === 'none' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060d08]/80 safe-area-pad pointer-events-auto">
          <div className="w-full max-w-sm bg-[#0d1912] border border-[#8ba884]/35 rounded p-6 text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-[#d9a441] mb-1">Jogo Pausado</p>
            <h2 className="font-display text-2xl font-bold text-[#f4f6f0] mb-6">
              Cap. {snap.chapterId} · {snap.chapterTitle}
            </h2>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => engineRef.current?.togglePause()}
                className="w-full py-2.5 text-sm font-semibold bg-[#d9a441] text-[#0c140e] rounded hover:bg-[#e8b654] cursor-pointer"
              >
                Continuar
              </button>
              <button
                onClick={() => setModal('chapters')}
                className="w-full py-2.5 text-sm font-medium bg-[#15281c] text-[#e5efe2] border border-white/10 rounded hover:bg-[#1e3727] cursor-pointer"
              >
                Selecionar Capítulo
              </button>
              <button
                onClick={() => setModal('settings')}
                className="w-full py-2.5 text-sm font-medium bg-[#15281c] text-[#e5efe2] border border-white/10 rounded hover:bg-[#1e3727] cursor-pointer"
              >
                Configurações
              </button>
              <button
                onClick={() => {
                  setModal('none');
                  engineRef.current?.retryChapter();
                }}
                className="w-full py-2.5 text-sm font-medium bg-[#15281c] text-[#e5efe2] border border-white/10 rounded hover:bg-[#1e3727] cursor-pointer"
              >
                Reiniciar Capítulo
              </button>
              <button
                onClick={() => {
                  setModal('none');
                  engineRef.current?.returnToMenu();
                }}
                className="w-full py-2.5 text-sm font-medium text-[#d4a59e] hover:bg-[#2a1715] rounded cursor-pointer"
              >
                Voltar ao Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cinematics: Chapter Intro, Dialogue, Death, Chapter Complete, Rescue Victory */}
      {!showPrepScreen && snap && (
        <CinematicOverlay
          snap={snap}
          onAdvanceDialogue={() => engineRef.current?.advanceDialogue()}
          onRetry={() => engineRef.current?.retryChapter()}
          onNextChapter={() => engineRef.current?.nextChapter()}
          onReturnMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Active Modals */}
      {snap && modal === 'inventory' && (
        <InventoryModal
          snap={snap}
          onUse={(id) => engineRef.current?.useItem(id)}
          onUpgradeSkill={(s) => engineRef.current?.upgradeSkill(s)}
          onClose={() => setModal('none')}
        />
      )}
      {snap && modal === 'crafting' && (
        <CraftingModal
          snap={snap}
          onCraft={(id) => engineRef.current?.craftRecipe(id)}
          onClose={() => setModal('none')}
        />
      )}
      {snap && modal === 'map' && <MapModal snap={snap} onClose={() => setModal('none')} />}
      {snap && modal === 'journal' && <JournalModal snap={snap} onClose={() => setModal('none')} />}
      {snap && modal === 'chapters' && (
        <ChapterSelectModal
          unlockedChapter={snap.unlockedChapter}
          completedChapters={snap.completedChapters}
          onSelect={(id) => {
            setModal('none');
            engineRef.current?.selectChapter(id);
          }}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdate={handleUpdateSettings}
          onClose={() => setModal('none')}
          installProps={installProps}
          offlineState={offlineState}
          isOnline={isOnline}
          onVerifyOffline={() => {
            setModal('none');
            void runOfflinePrep(true);
          }}
        />
      )}

      {/* Non-intrusive PWA update prompt */}
      <UpdateBanner
        needRefresh={pwaUpdate.needRefresh}
        isUpdating={pwaUpdate.isUpdating}
        onUpdate={() => void pwaUpdate.applyUpdate()}
        onDismiss={pwaUpdate.dismissUpdate}
      />
    </div>
  );
}
