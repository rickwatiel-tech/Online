import { useCallback, useRef, useState } from 'react';
import { RunResult, RunReward, SaveData, applyRun, loadSave, setActiveUser, writeSave } from './game/meta';
import { accountExists, deleteAccount, getSession, setSession } from './game/auth';
import { initAudio, setMuted } from './game/audio';
import { GameView } from './ui/GameView';
import { TownView } from './ui/TownView';
import { Hall } from './ui/Hall';
import { Armory } from './ui/Armory';
import { AuthScreen } from './ui/Auth';
import { AccountModal } from './ui/Account';
import { ResultScreen, ShopScreen, TitleScreen } from './ui/Screens';

type Screen = 'title' | 'town' | 'hall' | 'shop' | 'armory' | 'game' | 'result';
interface Session {
  user: string;
  save: SaveData;
}

function initSession(): Session | null {
  const u = getSession();
  if (!u) return null;
  if (u !== 'guest' && !accountExists(u)) {
    setSession(null);
    return null;
  }
  setActiveUser(u);
  const save = loadSave(u);
  setMuted(save.muted);
  return { user: u, save };
}

export default function App() {
  const [session, setSessionState] = useState<Session | null>(initSession);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const [screen, setScreen] = useState<Screen>('title');
  const [formId, setFormId] = useState(session?.save.selected ?? 'squire');
  const [mapId, setMapId] = useState(session?.save.selectedMap ?? 'forest');
  const [runKey, setRunKey] = useState(0);
  const [outcome, setOutcome] = useState<{ result: RunResult; reward: RunReward } | null>(null);
  const [showAccount, setShowAccount] = useState(false);

  const commit = useCallback((s: Session | null) => {
    sessionRef.current = s;
    setSessionState(s);
  }, []);

  const mutate = useCallback(
    <T,>(fn: (s: SaveData) => T): T => {
      const cur = sessionRef.current!;
      const next: SaveData = JSON.parse(JSON.stringify(cur.save));
      const r = fn(next);
      writeSave(next);
      commit({ ...cur, save: next });
      return r;
    },
    [commit],
  );

  const enter = (user: string) => {
    setActiveUser(user);
    setSession(user);
    const save = loadSave(user);
    setMuted(save.muted);
    initAudio();
    setFormId(save.selected);
    setScreen('title');
    commit({ user, save });
  };

  const logout = () => {
    setSession(null);
    setShowAccount(false);
    setOutcome(null);
    setScreen('title');
    commit(null);
  };

  const replaceSave = (s: SaveData) => {
    const cur = sessionRef.current!;
    writeSave(s);
    setMuted(s.muted);
    commit({ ...cur, save: s });
    setFormId(s.selected);
  };

  const startRun = (id: string, runMap?: string) => {
    initAudio();
    setFormId(id);
    const mid = runMap ?? sessionRef.current?.save.selectedMap ?? 'forest';
    setMapId(mid);
    setRunKey((k) => k + 1);
    setScreen('game');
  };

  const handleEnd = useCallback(
    (result: RunResult) => {
      const reward = mutate((s) => applyRun(s, result));
      setOutcome({ result, reward });
      setScreen('result');
    },
    [mutate],
  );

  const toggleMute = () => {
    initAudio();
    mutate((s) => {
      s.muted = !s.muted;
      setMuted(s.muted);
    });
  };

  if (!session) {
    return (
      <div className="h-full w-full overflow-hidden bg-[#07040f]">
        <AuthScreen onEnter={enter} />
      </div>
    );
  }
  const { save, user } = session;

  return (
    <div className="h-full w-full overflow-hidden bg-[#07040f]">
      {screen === 'title' && (
        <TitleScreen
          save={save}
          user={user}
          onTown={() => { initAudio(); setScreen('town'); }}
          onHall={() => { initAudio(); setScreen('hall'); }}
          onShop={() => { initAudio(); setScreen('shop'); }}
          onArmory={() => { initAudio(); setScreen('armory'); }}
          onAccount={() => { initAudio(); setShowAccount(true); }}
          onToggleMute={toggleMute}
        />
      )}
      {screen === 'town' && (
        <TownView
          save={save}
          mutate={mutate}
          onEmbark={(mid) => startRun(save.selected, mid)}
          onHall={() => setScreen('hall')}
          onShop={() => setScreen('shop')}
          onArmory={() => setScreen('armory')}
          onTitle={() => setScreen('title')}
          onAccount={() => setShowAccount(true)}
          onToggleMute={toggleMute}
        />
      )}
      {screen === 'hall' && <Hall save={save} mutate={mutate} onPlay={(id) => startRun(id)} onBack={() => setScreen('town')} onArmory={() => setScreen('armory')} />}
      {screen === 'shop' && <ShopScreen save={save} mutate={mutate} onBack={() => setScreen('town')} />}
      {screen === 'armory' && <Armory save={save} mutate={mutate} onBack={() => setScreen('town')} />}
      {screen === 'game' && <GameView key={runKey} save={save} formId={formId} mapId={mapId} onEnd={handleEnd} />}
      {screen === 'result' && outcome && (
        <ResultScreen
          save={save}
          result={outcome.result}
          reward={outcome.reward}
          onRetry={() => startRun(outcome.result.formId, outcome.result.mapId)}
          onTown={() => setScreen('town')}
          onHall={() => setScreen('hall')}
          onTitle={() => setScreen('title')}
          onArmory={() => setScreen('armory')}
        />
      )}
      {showAccount && (
        <AccountModal
          user={user}
          save={save}
          onClose={() => setShowAccount(false)}
          onLogout={logout}
          onDelete={() => { deleteAccount(user); logout(); }}
          onImport={replaceSave}
          onToggleMute={toggleMute}
        />
      )}
    </div>
  );
}
