import { SOUNDS, type SoundId } from '../audio/engine';

type Props = {
  bpm: number;
  onBpm: (n: number) => void;
  playing: boolean;
  onToggle: () => void;
  volume: number;
  onVolume: (n: number) => void;
  sound: SoundId;
  onSound: (id: SoundId) => void;
};

export function TempoControls({
  bpm,
  onBpm,
  playing,
  onToggle,
  volume,
  onVolume,
  sound,
  onSound,
}: Props) {
  return (
    <div className="tempo-panel">
      <button
        type="button"
        className={`play-btn ${playing ? 'is-playing' : ''}`}
        onClick={onToggle}
        aria-pressed={playing}
      >
        <span className="play-icon" aria-hidden>
          {playing ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.5v13l11-6.5L8 5.5z" />
            </svg>
          )}
        </span>
        {playing ? 'Stop' : 'Play'}
      </button>

      <div className="tempo-block">
        <div className="tempo-label-row">
          <span className="field-label">Tempo</span>
          <span className="bpm-readout">
            <input
              className="bpm-input"
              type="number"
              min={40}
              max={240}
              value={bpm}
              onChange={(e) => onBpm(clamp(Number(e.target.value) || 40, 40, 240))}
              aria-label="Beats per minute"
            />
            <span className="bpm-unit">BPM</span>
          </span>
        </div>
        <input
          className="slider"
          type="range"
          min={40}
          max={240}
          value={bpm}
          onChange={(e) => onBpm(Number(e.target.value))}
          aria-label="Tempo slider"
        />
        <div className="tempo-nudge">
          <button type="button" onClick={() => onBpm(clamp(bpm - 1, 40, 240))} aria-label="Decrease tempo">
            −1
          </button>
          <button type="button" onClick={() => onBpm(clamp(bpm + 1, 40, 240))} aria-label="Increase tempo">
            +1
          </button>
          <button type="button" onClick={() => onBpm(clamp(bpm - 5, 40, 240))} aria-label="Decrease tempo by 5">
            −5
          </button>
          <button type="button" onClick={() => onBpm(clamp(bpm + 5, 40, 240))} aria-label="Increase tempo by 5">
            +5
          </button>
        </div>
      </div>

      <div className="sound-block">
        <span className="field-label">Sound</span>
        <div className="sound-row" role="group" aria-label="Metronome sound">
          {SOUNDS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={sound === s.id ? 'sound-btn active' : 'sound-btn'}
              aria-pressed={sound === s.id}
              onClick={() => onSound(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="volume-block">
        <span className="field-label">Volume</span>
        <input
          className="slider"
          type="range"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          onChange={(e) => onVolume(Number(e.target.value) / 100)}
          aria-label="Volume"
        />
      </div>
    </div>
  );
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}
