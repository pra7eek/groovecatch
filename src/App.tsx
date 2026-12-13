import { useEffect, useRef, useState } from 'react';
import { GrooveEngine, type EngineSnapshot } from './audio/grooveEngine';
import type { DrumVoice, KitId, StyleId, VoiceHitEvent } from './audio/types';
import { ConsoleControls } from './components/ConsoleControls';
import { GrooveRing } from './components/GrooveRing';
import { SettingsDialog, type ColorSchemePref } from './components/SettingsDialog';

const THEME_STORAGE_KEY = 'groovecatch-color-scheme';

function readStoredTheme(): ColorSchemePref {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage errors
  }
  return 'system';
}

function applyThemeMeta(pref: ColorSchemePref): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', pref === 'system' ? 'light dark' : pref);
  }
}

export function App() {
  const engineRef = useRef<GrooveEngine | null>(null);
  const [snapshot, setSnapshot] = useState<EngineSnapshot | null>(null);
  const [activeVoices, setActiveVoices] = useState<Record<string, number>>({});
  const [pulseActive, setPulseActive] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [themePref, setThemePref] = useState<ColorSchemePref>(() => readStoredTheme());
  const [systemScheme, setSystemScheme] = useState<'light' | 'dark'>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  );

  // Sync system scheme listener & cross-tab storage
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      setSystemScheme(e.matches ? 'dark' : 'light');
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const next = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setThemePref(next);
        applyThemeMeta(next);
      }
    };
    mq.addEventListener('change', handleMediaChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      mq.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  // Initialize audio groove engine once
  useEffect(() => {
    let pulseTimer: number | null = null;
    const engine = new GrooveEngine({
      onSnapshot: (next) => {
        setSnapshot(next);
      },
      onHit: (hit: VoiceHitEvent) => {
        const now = Date.now();
        setActiveVoices((prev) => ({
          ...prev,
          [hit.voice]: now,
        }));
        if (hit.voice === 'kick' || hit.voice === 'cajon_bass' || hit.voice === 'snare' || hit.voice === 'cajon_slap') {
          setPulseActive(true);
          if (pulseTimer !== null) clearTimeout(pulseTimer);
          pulseTimer = window.setTimeout(() => setPulseActive(false), 95);
        }
      },
    });
    engineRef.current = engine;
    setSnapshot(engine.getSnapshot());

    return () => {
      if (pulseTimer !== null) clearTimeout(pulseTimer);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Fade pad lit indicators smoothly
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setActiveVoices((prev) => {
        const keys = Object.keys(prev);
        if (keys.length === 0) return prev;
        let changed = false;
        const next: Record<string, number> = {};
        for (const k of keys) {
          if (now - prev[k] < 160) {
            next[k] = prev[k];
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 65);
    return () => clearInterval(interval);
  }, []);

  // Keyboard shortcuts for hands-free jamming
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (settingsOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'BUTTON')
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        const eng = engineRef.current;
        if (!eng) return;
        const current = eng.getSnapshot();
        if (current.mode === 'idle') {
          eng.startJamming();
        } else {
          eng.stop();
        }
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        engineRef.current?.registerLiveBeatInput(0.84);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        void engineRef.current?.startListening();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  const handleThemeChange = (pref: ColorSchemePref) => {
    setThemePref(pref);
    applyThemeMeta(pref);
    try {
      if (pref === 'system') {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, pref);
      }
    } catch {
      // Ignore storage errors
    }
  };

  if (!snapshot) return null;

  const handleKitChange = (kit: KitId) => {
    engineRef.current?.setKit(kit);
  };

  const handleStyleSelect = (styleId: StyleId) => {
    engineRef.current?.setStyle(styleId);
  };

  const handleTriggerPad = (voice: DrumVoice) => {
    engineRef.current?.triggerPad(voice, 0.88);
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-block">
          <span className="brand-dot" data-mode={snapshot.mode} aria-hidden="true" />
          <h1>GrooveCatch</h1>
          <span className="brand-tagline">Pocket jam companion</span>
        </div>

        <div className="header-controls">
          <div className="kit-switch" role="group" aria-label="Percussion instrument">
            <button
              type="button"
              className="kit-option"
              aria-pressed={snapshot.kit === 'drums'}
              onClick={() => handleKitChange('drums')}
            >
              Drum Kit
            </button>
            <button
              type="button"
              className="kit-option"
              aria-pressed={snapshot.kit === 'cajon'}
              onClick={() => handleKitChange('cajon')}
            >
              Cajón
            </button>
          </div>

          <button
            type="button"
            className="settings-trigger"
            onClick={() => setSettingsOpen(true)}
          >
            Preferences
          </button>
        </div>
      </header>

      <main className="main-console">
        <GrooveRing
          snapshot={snapshot}
          pulseActive={pulseActive}
          onStartListening={() => void engineRef.current?.startListening()}
          onStartJamming={() => engineRef.current?.startJamming()}
          onStop={() => engineRef.current?.stop()}
          onTapTempo={() => engineRef.current?.registerLiveBeatInput(0.84)}
          onBpmChange={(bpm) => engineRef.current?.setBpm(bpm)}
          onToggleTempoLock={() =>
            engineRef.current?.setTempoLocked(!snapshot.tempoLocked)
          }
        />

        <ConsoleControls
          snapshot={snapshot}
          activeVoices={activeVoices}
          onSelectStyle={handleStyleSelect}
          onChangeIntensityMode={(mode) => engineRef.current?.setIntensityMode(mode)}
          onChangeSwing={(val) => engineRef.current?.setSwing(val)}
          onChangeHumanize={(val) => engineRef.current?.setHumanize(val)}
          onChangeVolume={(val) => engineRef.current?.setVolume(val)}
          onChangeSensitivity={(val) => engineRef.current?.setMicSensitivity(val)}
          onToggleAutoFills={(checked) => engineRef.current?.setAutoFills(checked)}
          onToggleDynamicFollow={(checked) =>
            engineRef.current?.setDynamicFollow(checked)
          }
          onToggleAutoAdapt={(checked) =>
            engineRef.current?.setAutoAdaptGroove(checked)
          }
          onTriggerPad={handleTriggerPad}
        />
      </main>

      <footer className="console-footer">
        <p>
          Synthesized locally with Web Audio API. Press Space to jam or T to tap tempo.
        </p>
      </footer>

      <SettingsDialog
        open={settingsOpen}
        themePref={themePref}
        systemScheme={systemScheme}
        onChangeTheme={handleThemeChange}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
