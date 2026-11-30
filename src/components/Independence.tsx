export type Step = 0 | 1 | 2;

export type StaffPattern = {
  id: string;
  upper: number;
  lower: number;
  upperRhythm: Step[];
  lowerRhythm: Step[];
};

export type RhythmShape = 'all' | 'accent1' | 'odds' | 'evens' | 'skip1' | 'groups3';

const MIN = 3;
const MAX = 21;
const PRESETS: [number, number][] = [
  [3, 4],
  [3, 5],
  [4, 5],
  [5, 7],
  [7, 8],
  [5, 8],
  [9, 8],
  [7, 11],
  [11, 13],
  [15, 16],
];

const SHAPES: { id: RhythmShape; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'accent1', label: 'Accent 1' },
  { id: 'odds', label: 'Odds' },
  { id: 'evens', label: 'Evens' },
  { id: 'skip1', label: 'Skip 1' },
  { id: 'groups3', label: 'Groups of 3' },
];

type StageProps = {
  staffs: StaffPattern[];
  selectedId: string;
  elapsed: number;
  bpm: number;
  playing: boolean;
  onSelect: (id: string) => void;
  onChange: (id: string, upper: number, lower: number) => void;
  onToggle: (id: string, voice: 'upper' | 'lower', index: number) => void;
  onRemove: (id: string) => void;
};

type RailProps = {
  staffs: StaffPattern[];
  selectedId: string;
  onAdd: () => void;
  onApplyPreset: (upper: number, lower: number) => void;
  onShape: (voice: 'upper' | 'lower', shape: RhythmShape) => void;
};

export function makeStaff(id: string, upper: number, lower: number): StaffPattern {
  return {
    id,
    upper,
    lower,
    upperRhythm: rhythmShape(upper, 'all'),
    lowerRhythm: rhythmShape(lower, 'all'),
  };
}

export function fitRhythm(current: number[] | undefined, count: number): Step[] {
  return Array.from({ length: count }, (_, i) => {
    const value = current?.[i];
    return value === 0 || value === 2 ? value : 1;
  });
}

export function rhythmShape(count: number, kind: RhythmShape): Step[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    if (kind === 'accent1') return i === 0 ? 2 : 1;
    if (kind === 'odds') return n % 2 === 1 ? 1 : 0;
    if (kind === 'evens') return n % 2 === 0 ? 1 : 0;
    if (kind === 'skip1') return i === 0 ? 0 : 1;
    if (kind === 'groups3') return i % 3 === 0 ? 2 : 1;
    return 1;
  });
}

export function nextStep(value: Step): Step {
  if (value === 1) return 2;
  if (value === 2) return 0;
  return 1;
}

export function IndependenceStage({
  staffs,
  selectedId,
  elapsed,
  bpm,
  playing,
  onSelect,
  onChange,
  onToggle,
  onRemove,
}: StageProps) {
  return (
    <div className="indep-stage-inner">
      <div className="viz-caption indep-caption">
        <h1 className="viz-title">Independence</h1>
        <p className="viz-sub">
          Two counts share one staff. Click any number to change its rhythm: note, accent, then rest.
        </p>
      </div>
      <div className="indep-stack">
        {staffs.map((staff) => {
          const phase = staffPhase(elapsed, bpm, staff.upper);
          const selected = staff.id === selectedId;
          const width = Math.max(staff.upper, staff.lower, 8) * 42;
          const upper = fitRhythm(staff.upperRhythm, staff.upper);
          const lower = fitRhythm(staff.lowerRhythm, staff.lower);
          return (
            <article
              key={staff.id}
              className={selected ? 'indep-staff is-selected' : 'indep-staff'}
              onClick={() => onSelect(staff.id)}
            >
              <header className="indep-staff-head">
                <div className="indep-pair" onClick={(e) => e.stopPropagation()}>
                  <CountBox
                    label="Upper"
                    value={staff.upper}
                    onChange={(n) => onChange(staff.id, n, staff.lower)}
                  />
                  <span className="indep-colon" aria-hidden>
                    :
                  </span>
                  <CountBox
                    label="Lower"
                    value={staff.lower}
                    onChange={(n) => onChange(staff.id, staff.upper, n)}
                  />
                </div>
                <div className="indep-staff-meta">
                  {selected && <span className="indep-sound">Sound</span>}
                  <span className="indep-meet">Together × {gcd(staff.upper, staff.lower)}</span>
                  {staffs.length > 1 && (
                    <button
                      type="button"
                      className="ghost-x"
                      aria-label={`Remove ${staff.upper} against ${staff.lower}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemove(staff.id);
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              </header>
              <div className="indep-body">
                <div className="indep-clef" aria-hidden>
                  <span>{staff.upper}</span>
                  <span>{staff.lower}</span>
                </div>
                <div className="indep-scroll">
                  <div className="indep-paper" style={{ width }}>
                    {[0, 1, 2, 3, 4].map((line) => (
                      <span key={line} className="indep-line" style={{ top: 14 + line * 22 }} />
                    ))}
                    <span className="indep-playhead" style={{ left: trackX(phase) }} />
                    <Voice
                      steps={upper}
                      phase={phase}
                      playing={playing}
                      kind="upper"
                      onToggle={(index) => onToggle(staff.id, 'upper', index)}
                    />
                    <Voice
                      steps={lower}
                      phase={phase}
                      playing={playing}
                      kind="lower"
                      onToggle={(index) => onToggle(staff.id, 'lower', index)}
                    />
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function IndependenceRail({
  staffs,
  selectedId,
  onAdd,
  onApplyPreset,
  onShape,
}: RailProps) {
  const selected = staffs.find((s) => s.id === selectedId) ?? staffs[0];
  return (
    <div className="legend-panel indep-rail">
      <span className="field-label">Staffs</span>
      <p className="legend-note">
        Each number is its own hit. Click it on the staff, or set a rhythm for the whole upper or lower count.
      </p>
      {selected && (
        <p className="lcm-note">
          Sounding <strong>{selected.upper}:{selected.lower}</strong>
        </p>
      )}
      {selected && (
        <>
          <ShapeRow label="Upper rhythm" onShape={(shape) => onShape('upper', shape)} />
          <ShapeRow label="Lower rhythm" onShape={(shape) => onShape('lower', shape)} />
        </>
      )}
      <div className="presets">
        <span className="field-label">Combinations</span>
        <div className="preset-row">
          {PRESETS.map(([a, b]) => (
            <button
              key={`${a}-${b}`}
              type="button"
              className={
                selected && selected.upper === a && selected.lower === b
                  ? 'preset active'
                  : 'preset'
              }
              onClick={() => onApplyPreset(a, b)}
            >
              {a}:{b}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="add-layer"
        onClick={onAdd}
        disabled={staffs.length >= 6}
      >
        {staffs.length >= 6 ? 'Six staffs max' : '+ Add staff'}
      </button>
    </div>
  );
}

function ShapeRow({
  label,
  onShape,
}: {
  label: string;
  onShape: (shape: RhythmShape) => void;
}) {
  return (
    <div className="indep-shapes">
      <span className="field-label">{label}</span>
      <div className="preset-row">
        {SHAPES.map((shape) => (
          <button key={shape.id} type="button" className="preset" onClick={() => onShape(shape.id)}>
            {shape.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function CountBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="indep-count">
      <span className="indep-count-label">{label}</span>
      <div className="stepper">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(clamp(value - 1))}>
          −
        </button>
        <input
          type="number"
          min={MIN}
          max={MAX}
          value={value}
          aria-label={label}
          onChange={(e) => onChange(clamp(Number(e.target.value) || MIN))}
        />
        <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(clamp(value + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

function Voice({
  steps,
  phase,
  playing,
  kind,
  onToggle,
}: {
  steps: Step[];
  phase: number;
  playing: boolean;
  kind: 'upper' | 'lower';
  onToggle: (index: number) => void;
}) {
  const top = kind === 'upper' ? 23 : 67;
  return (
    <>
      {steps.map((step, i) => {
        const at = i / steps.length;
        const dist = Math.min(Math.abs(phase - at), 1 - Math.abs(phase - at));
        const hot = playing && step > 0 && dist < 0.45 / steps.length;
        const state = step === 0 ? 'rest' : step === 2 ? 'accent' : 'note';
        return (
          <button
            key={i}
            type="button"
            className={
              hot
                ? `indep-note is-${kind} is-${state} is-hot`
                : `indep-note is-${kind} is-${state}`
            }
            style={{ left: trackX(at), top }}
            aria-label={`${kind} ${i + 1}, ${state}`}
            aria-pressed={step > 0}
            onClick={(e) => {
              e.stopPropagation();
              onToggle(i);
            }}
          >
            {i + 1}
          </button>
        );
      })}
    </>
  );
}

function trackX(amount: number) {
  return `calc(16px + (100% - 32px) * ${amount})`;
}

function staffPhase(elapsed: number, bpm: number, upper: number) {
  const dur = (60 / Math.max(1, bpm)) * upper;
  if (dur <= 0) return 0;
  return (elapsed % dur) / dur;
}

function clamp(n: number) {
  return Math.max(MIN, Math.min(MAX, Math.round(n)));
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
