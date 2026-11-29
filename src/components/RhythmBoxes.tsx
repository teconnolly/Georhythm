type Props = {
  mode: 'polyrhythm' | 'polymeter';
  onMode: (m: 'polyrhythm' | 'polymeter') => void;
  layers: number[];
  onLayers: (layers: number[]) => void;
};

const PRESETS: { label: string; layers: number[]; mode: 'polyrhythm' | 'polymeter' }[] = [
  { label: '3:2', layers: [3, 2], mode: 'polyrhythm' },
  { label: '4:3', layers: [4, 3], mode: 'polyrhythm' },
  { label: '5:4', layers: [5, 4], mode: 'polyrhythm' },
  { label: '7:5', layers: [7, 5], mode: 'polyrhythm' },
  { label: '5:7:3', layers: [5, 7, 3], mode: 'polyrhythm' },
  { label: 'PM 5/4', layers: [5, 4], mode: 'polymeter' },
  { label: 'PM 7/5', layers: [7, 5], mode: 'polymeter' },
  { label: 'PM 9/8', layers: [9, 8], mode: 'polymeter' },
];

export function RhythmBoxes({ mode, onMode, layers, onLayers }: Props) {
  const setLayer = (index: number, value: number) => {
    const next = [...layers];
    next[index] = clamp(value, 1, 21);
    onLayers(next);
  };

  const addLayer = () => {
    if (layers.length >= 4) return;
    onLayers([...layers, Math.min(21, (layers[layers.length - 1] || 4) + 1)]);
  };

  const removeLayer = (index: number) => {
    if (layers.length <= 1) return;
    onLayers(layers.filter((_, i) => i !== index));
  };

  const ratio =
    mode === 'polyrhythm'
      ? layers.join(':')
      : layers.map((n) => `${n}`).join(' / ');

  return (
    <div className="rhythm-panel">
      <div className="mode-toggle" role="group" aria-label="Rhythm mode">
        <button
          type="button"
          className={mode === 'polyrhythm' ? 'active' : ''}
          onClick={() => onMode('polyrhythm')}
        >
          Polyrhythm
        </button>
        <button
          type="button"
          className={mode === 'polymeter' ? 'active' : ''}
          onClick={() => onMode('polymeter')}
        >
          Polymeter
        </button>
      </div>

      <p className="mode-hint">
        {mode === 'polyrhythm'
          ? 'Same cycle, different subdivisions — they meet at every downbeat of the cycle.'
          : 'Shared pulse, independent meters — they realign every LCM of the meters.'}
      </p>

      <div className="ratio-display" aria-live="polite">
        <span className="ratio-kicker">{mode === 'polyrhythm' ? 'Ratio' : 'Meters'}</span>
        <span className="ratio-value">{ratio}</span>
      </div>

      <div className="layer-boxes">
        {layers.map((value, i) => (
          <div className="layer-box" key={`layer-${i}`} style={{ ['--layer-color' as string]: layerColor(i) }}>
            <div className="layer-box-head">
              <span>Layer {String.fromCharCode(65 + i)}</span>
              {layers.length > 1 && (
                <button
                  type="button"
                  className="ghost-x"
                  onClick={() => removeLayer(i)}
                  aria-label={`Remove layer ${i + 1}`}
                >
                  ×
                </button>
              )}
            </div>
            <div className="stepper">
              <button
                type="button"
                onClick={() => setLayer(i, value - 1)}
                aria-label={`Decrease layer ${i + 1}`}
              >
                −
              </button>
              <input
                type="number"
                min={1}
                max={21}
                value={value}
                onChange={(e) => setLayer(i, Number(e.target.value) || 1)}
                aria-label={`Layer ${i + 1} divisions`}
              />
              <button
                type="button"
                onClick={() => setLayer(i, value + 1)}
                aria-label={`Increase layer ${i + 1}`}
              >
                +
              </button>
            </div>
            <input
              className="slider layer-slider"
              type="range"
              min={1}
              max={21}
              value={value}
              onChange={(e) => setLayer(i, Number(e.target.value))}
              aria-label={`Layer ${i + 1} slider`}
            />
          </div>
        ))}
      </div>

      {layers.length < 4 && (
        <button type="button" className="add-layer" onClick={addLayer}>
          + Add layer (max 4)
        </button>
      )}

      <div className="presets">
        <span className="field-label">Presets</span>
        <div className="preset-row">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={
                p.mode === mode && arraysEqual(p.layers, layers) ? 'preset active' : 'preset'
              }
              onClick={() => {
                onMode(p.mode);
                onLayers([...p.layers]);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, Math.round(n)));
}

function layerColor(i: number) {
  return ['#ffffff', '#b5b5b5', '#6e6e6e', '#e4e4e4'][i % 4];
}

function arraysEqual(a: number[], b: number[]) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}
