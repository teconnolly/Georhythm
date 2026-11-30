import { useCallback, useEffect, useRef, useState } from 'react';
import { engine, type SoundId } from './audio/engine';
import { GeometricViz } from './components/GeometricViz';
import {
  IndependenceRail,
  IndependenceStage,
  fitRhythm,
  makeStaff,
  nextStep,
  rhythmShape,
  type StaffPattern,
} from './components/Independence';
import { RhythmBoxes } from './components/RhythmBoxes';
import { TempoControls } from './components/TempoControls';
import { WorldRhythms } from './components/WorldRhythms';
import { WORLD_RHYTHMS, type WorldRhythm } from './data/worldRhythms';
import './App.css';

type Tab = 'geo' | 'world' | 'indep';

export default function App() {
  const [tab, setTab] = useState<Tab>('geo');
  const [bpm, setBpm] = useState(108);
  const [volume, setVolume] = useState(0.7);
  const [sound, setSound] = useState<SoundId>('click');
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<'polyrhythm' | 'polymeter'>('polyrhythm');
  const [layers, setLayers] = useState<number[]>([3, 2]);
  const [phase, setPhase] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [worldId, setWorldId] = useState<string | null>(null);
  const [worldRhythm, setWorldRhythm] = useState<WorldRhythm | null>(null);
  const [staffs, setStaffs] = useState<StaffPattern[]>([
    makeStaff('s1', 3, 4),
    makeStaff('s2', 5, 7),
  ]);
  const [staffId, setStaffId] = useState('s1');
  const staffSeq = useRef(3);

  const applyRhythm = useCallback(() => {
    if (tab === 'world' && worldRhythm) {
      engine.configurePattern(bpm, worldRhythm.steps, worldRhythm.subdivision);
    } else if (tab === 'indep') {
      const staff = staffs.find((s) => s.id === staffId) ?? staffs[0];
      if (staff) {
        engine.configureIndependence(
          bpm,
          fitRhythm(staff.upperRhythm, staff.upper),
          fitRhythm(staff.lowerRhythm, staff.lower),
        );
      }
    } else {
      engine.configurePolyrhythm(bpm, layers, mode);
    }
  }, [bpm, tab, worldRhythm, layers, mode, staffs, staffId]);

  useEffect(() => {
    applyRhythm();
    if (engine.isPlaying()) engine.reanchor();
  }, [applyRhythm]);

  useEffect(() => {
    engine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    engine.setSound(sound);
  }, [sound]);

  useEffect(() => {
    engine.setOnTick((p, e) => {
      setPhase(p);
      setElapsed(e);
    });
    return () => {
      engine.setOnTick(null);
      engine.stop();
    };
  }, []);

  const togglePlay = async () => {
    applyRhythm();
    engine.setVolume(volume);
    if (playing) {
      engine.stop();
      setPlaying(false);
      setPhase(0);
      setElapsed(0);
    } else {
      await engine.start();
      setPlaying(true);
    }
  };

  const handleBpm = (n: number) => {
    setBpm(n);
  };

  const handleVolume = (n: number) => {
    setVolume(n);
    engine.setVolume(n);
  };

  const handleSelectWorld = (r: WorldRhythm) => {
    setWorldId(r.id);
    setWorldRhythm(r);
    setBpm(r.defaultBpm);
  };

  const switchTab = (next: Tab) => {
    if (playing) {
      engine.stop();
      setPlaying(false);
      setPhase(0);
      setElapsed(0);
    }
    setTab(next);
    if (next === 'world' && !worldRhythm) {
      const def = WORLD_RHYTHMS[0];
      setWorldId(def.id);
      setWorldRhythm(def);
      setBpm(def.defaultBpm);
    }
  };

  const vizLayers =
    tab === 'world' && worldRhythm ? [worldRhythm.steps.length] : layers;
  const vizPattern =
    tab === 'world' && worldRhythm ? worldRhythm.steps : null;
  const sounding = staffs.find((s) => s.id === staffId) ?? staffs[0];
  const vizMode = tab === 'world' ? 'polyrhythm' : mode;
  const vizLabel =
    tab === 'world' && worldRhythm
      ? worldRhythm.name
      : mode === 'polyrhythm'
        ? `Polyrhythm ${layers.join(':')}`
        : `Polymeter ${layers.join('/')}`;

  return (
    <div className="app">
      <div className="atmosphere" aria-hidden />

      <header className="topbar">
        <div className="brand-lockup">
          <img className="brand-mark" src="/icon.svg" alt="" width="56" height="56" />
          <div className="brand-text">
            <span className="brand">Georhythm</span>
            <span className="brand-tag">Geometric rhythm metronome</span>
          </div>
        </div>
        <nav className="tabs" aria-label="Primary">
          <button
            type="button"
            className={tab === 'geo' ? 'tab active' : 'tab'}
            onClick={() => switchTab('geo')}
          >
            Polyrhythm
          </button>
          <button
            type="button"
            className={tab === 'world' ? 'tab active' : 'tab'}
            onClick={() => switchTab('world')}
          >
            World Rhythms
          </button>
          <button
            type="button"
            className={tab === 'indep' ? 'tab active' : 'tab'}
            onClick={() => switchTab('indep')}
          >
            Independence
          </button>
        </nav>
      </header>

      <main className="stage">
        <aside className="rail rail-left">
          <TempoControls
            bpm={bpm}
            onBpm={handleBpm}
            playing={playing}
            onToggle={togglePlay}
            volume={volume}
            onVolume={handleVolume}
            sound={sound}
            onSound={setSound}
          />
          {tab === 'geo' && (
            <RhythmBoxes
              mode={mode}
              onMode={setMode}
              layers={layers}
              onLayers={setLayers}
            />
          )}
          {tab === 'indep' && (
            <div className="world-selected">
              <span className="field-label">Now sounding</span>
              {sounding ? (
                <>
                  <strong>
                    {sounding.upper}:{sounding.lower}
                  </strong>
                  <span>Upper and lower counts share one bar.</span>
                </>
              ) : (
                <span className="muted">Add a staff to begin.</span>
              )}
            </div>
          )}
          {tab === 'world' && (
            <div className="world-selected">
              <span className="field-label">Now loaded</span>
              {worldRhythm ? (
                <>
                  <strong>{worldRhythm.name}</strong>
                  <span>
                    {worldRhythm.tradition} · {worldRhythm.steps.length} steps · subdiv{' '}
                    {worldRhythm.subdivision}
                  </span>
                </>
              ) : (
                <span className="muted">Pick a rhythm from the list →</span>
              )}
            </div>
          )}
        </aside>

        <section className={tab === 'indep' ? 'viz-stage indep-stage' : 'viz-stage'}>
          {tab === 'indep' ? (
            <IndependenceStage
              staffs={staffs}
              selectedId={staffId}
              elapsed={playing ? elapsed : 0}
              bpm={bpm}
              playing={playing}
              onSelect={setStaffId}
              onChange={(id, upper, lower) => {
                setStaffs((list) =>
                  list.map((s) =>
                    s.id === id
                      ? {
                          ...s,
                          upper,
                          lower,
                          upperRhythm: fitRhythm(s.upperRhythm, upper),
                          lowerRhythm: fitRhythm(s.lowerRhythm, lower),
                        }
                      : s,
                  ),
                );
              }}
              onToggle={(id, voice, index) => {
                setStaffId(id);
                setStaffs((list) =>
                  list.map((s) => {
                    if (s.id !== id) return s;
                    const key = voice === 'upper' ? 'upperRhythm' : 'lowerRhythm';
                    const count = voice === 'upper' ? s.upper : s.lower;
                    const rhythm = fitRhythm(s[key], count);
                    rhythm[index] = nextStep(rhythm[index]);
                    return { ...s, [key]: rhythm };
                  }),
                );
              }}
              onRemove={(id) => {
                const next = staffs.filter((s) => s.id !== id);
                setStaffs(next);
                if (id === staffId) setStaffId(next[0]?.id ?? '');
              }}
            />
          ) : (
          <>
          <GeometricViz
            layers={vizLayers}
            phase={phase}
            playing={playing}
            mode={vizMode}
            pattern={vizPattern}
            label={vizLabel}
          />
          <div className="viz-caption">
            <h1 className="viz-title">{vizLabel}</h1>
            <p className="viz-sub">
              {tab === 'world'
                ? worldRhythm?.description ||
                  'Latin, African, and Indian timelines — claves, cáscara, mambo, talas, and bells.'
                : mode === 'polyrhythm'
                  ? 'Concentric polygons share one cycle. Each ring divides the cycle into equal hits.'
                  : 'Shared pulse, independent meters. Accents sit on each layer’s meter until the LCM.'}
            </p>
          </div>
          </>
          )}
        </section>

        <aside className="rail rail-right">
          {tab === 'indep' ? (
            <IndependenceRail
              staffs={staffs}
              selectedId={staffId}
              onAdd={() => {
                if (staffs.length >= 6) return;
                const id = `s${staffSeq.current++}`;
                setStaffs((list) => [...list, makeStaff(id, 4, 5)]);
                setStaffId(id);
              }}
              onApplyPreset={(upper, lower) => {
                setStaffs((list) =>
                  list.map((s) =>
                    s.id === staffId
                      ? {
                          ...s,
                          upper,
                          lower,
                          upperRhythm: fitRhythm(s.upperRhythm, upper),
                          lowerRhythm: fitRhythm(s.lowerRhythm, lower),
                        }
                      : s,
                  ),
                );
              }}
              onShape={(voice, shape) => {
                setStaffs((list) =>
                  list.map((s) => {
                    if (s.id !== staffId) return s;
                    return voice === 'upper'
                      ? { ...s, upperRhythm: rhythmShape(s.upper, shape) }
                      : { ...s, lowerRhythm: rhythmShape(s.lower, shape) };
                  }),
                );
              }}
            />
          ) : tab === 'world' ? (
            <WorldRhythms selectedId={worldId} onSelect={handleSelectWorld} />
          ) : (
            <div className="legend-panel">
              <span className="field-label">Layers</span>
              <ul className="legend-list">
                {layers.map((n, i) => (
                  <li key={i}>
                    <span
                      className="swatch"
                      style={{ background: ['#fff', '#b5b5b5', '#6e6e6e', '#e4e4e4'][i] }}
                    />
                    Layer {String.fromCharCode(65 + i)} — {n}{' '}
                    {mode === 'polyrhythm' ? 'hits / cycle' : `pulse meter`}
                  </li>
                ))}
              </ul>
              <p className="legend-note">
                Divisions from 1–21. Add up to four simultaneous layers. White is primary;
                lighter to darker grays follow.
              </p>
              <div className="lcm-note">
                {mode === 'polymeter' && layers.length >= 2 && (
                  <p>
                    Realigns every <strong>{lcmOf(layers)}</strong> pulses
                  </p>
                )}
                {mode === 'polyrhythm' && layers.length >= 2 && (
                  <p>
                    Cross-rhythm <strong>{layers.join(':')}</strong> inside one cycle of{' '}
                    {layers[0]} beats
                  </p>
                )}
              </div>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}

function lcmOf(nums: number[]) {
  const g = (a: number, b: number): number => (b === 0 ? a : g(b, a % b));
  const l = (a: number, b: number) => (a * b) / g(a, b);
  return nums.reduce((acc, n) => l(acc, n), 1);
}
