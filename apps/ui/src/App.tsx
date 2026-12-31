import { useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { IconRail } from '@/components/IconRail';
import { TopBar } from '@/components/TopBar';
import { ConnectionScreen } from '@/components/ConnectionScreen';
import { FactoryMapView } from '@/components/FactoryMapView';
import { LeadChatView } from '@/components/LeadChatView';
import { FactoryBoardView } from '@/components/FactoryBoardView';
import { CardDetailView } from '@/components/CardDetailView';
import { MorningBriefing } from '@/components/MorningBriefing';
import { RuleStewardView } from '@/components/RuleStewardView';
import { ComplianceSettings } from '@/components/ComplianceSettings';
import { NewFactoryModal } from '@/components/NewFactoryModal';
import { AddRepoModal } from '@/components/AddRepoModal';
import { ThemeStudioModal } from '@/components/ThemeStudioModal';
import { CommandPalette } from '@/components/CommandPalette';
import { ToastStack } from '@/components/ToastStack';
import { tCurrent } from '@/i18n';
import {
  listenDaemonError,
  listenDaemonRestarted,
  listenTrayAction,
} from '@/lib/tauri';
import { useFactoryStore } from '@/store/factoryStore';

export function App() {
  const conn = useFactoryStore((s) => s.conn);
  const activeView = useFactoryStore((s) => s.activeView);
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);
  const connect = useFactoryStore((s) => s.connect);
  const disconnect = useFactoryStore((s) => s.disconnect);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const pushToast = useFactoryStore((s) => s.pushToast);

  useEffect(() => {
    void connect();
    let unlistenTray: (() => void) | null = null;
    let unlistenRestart: (() => void) | null = null;
    let unlistenDaemonErr: (() => void) | null = null;

    void listenTrayAction((action) => {
      if (action === 'open_factory_map') setActiveView('map');
      else if (action === 'morning_briefing') setActiveView('briefing');
      else if (action === 'toggle_night_shift') void toggleNightShift();
    }).then((fn) => {
      unlistenTray = fn;
    });

    void listenDaemonRestarted((nextConn) => {
      pushToast({
        tone: 'warning',
        title: tCurrent('toast.daemonRestarted'),
        detail: tCurrent('toast.daemonRestartedDetail', { port: nextConn.port }),
      });
      void connect(nextConn);
    }).then((fn) => {
      unlistenRestart = fn;
    });

    void listenDaemonError((msg) => {
      pushToast({
        tone: 'error',
        title: tCurrent('toast.sidecarError'),
        detail: msg,
      });
    }).then((fn) => {
      unlistenDaemonErr = fn;
    });

    return () => {
      unlistenTray?.();
      unlistenRestart?.();
      unlistenDaemonErr?.();
      disconnect();
    };
  }, [connect, disconnect, setActiveView, toggleNightShift, pushToast]);

  if (!conn) {
    return (
      <MotionConfig reducedMotion="user">
        <ConnectionScreen />
        <ToastStack />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <TopBar />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <IconRail />

          <main className="relative min-w-0 flex-1 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              {selectedCardId ? (
                <motion.div
                  key={`card-${selectedCardId}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="h-full w-full"
                >
                  <CardDetailView />
                </motion.div>
              ) : (
                <motion.div
                  key={activeView}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="h-full w-full"
                >
                  {activeView === 'map' && <FactoryMapView />}
                  {activeView === 'chat' && <LeadChatView />}
                  {activeView === 'board' && <FactoryBoardView />}
                  {activeView === 'briefing' && <MorningBriefing />}
                  {activeView === 'rules' && <RuleStewardView />}
                  {activeView === 'settings' && <ComplianceSettings />}
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        </div>

        <NewFactoryModal />
        <AddRepoModal />
        <ThemeStudioModal />
        <CommandPalette />
        <ToastStack />
      </div>
    </MotionConfig>
  );
}
export default App;
