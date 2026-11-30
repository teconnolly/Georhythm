export type StaffPattern = {
  id: string;
  upper: number;
  lower: number;
};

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

type StageProps = {
  staffs: StaffPattern[];
  selectedId: string;
  elapsed: number;
  bpm: number;
  playing: boolean;
  onSelect: (id: string) => void;
  onChange: (id: string, upper: number, lower: number) => void;
  onRemove: (id: string) => void;
};

type RailProps = {
  staffs: StaffPattern[];
  selectedId: string;
  onAdd: () => void;
  onApplyPreset: (upper: number, lower: number) => void;
};

export function IndependenceStage({
  staffs,
  selectedId,
  elapsed,
  bpm,
  playing,
  onSelect,
  onChange,
  onRemove,
}: StageProps) {
  return (
    <div className="indep-stage-inner">
      <div className="viz-caption indep-caption">
        <h1 className="viz-title">Independence</h1>
        <p className="viz-sub">
          Two counts share one staff. Pick any pair from 3 to 21 and watch the numbers pass through each other.
        </p>
      </div>
      <div className="indep-stack">
        {staffs.map((staff) => {
          const phase = staffPhase(elapsed, bpm, staff.upper);
          const selected = staff.id === selectedId;
          const width = Math.max(staff.upper, staff.lower, 8) * 42;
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
                  <div
                    className="indep-paper"
                    style={{ width }}
                    role="img"
                    aria-label={`${staff.upper} against ${staff.lower}`}
                  >
                    {[0, 1, 2, 3, 4].map((line) => (
                      <span key={line} className="indep-line" style={{ top: 14 + line * 22 }} />
                    ))}
                    <span
                      className="indep-playhead"
                      style={{ left: trackX(phase) }}
                      data-playing={playing ? 'true' : 'false'}
                    />
                    <Voice
                      count={staff.upper}
                      phase={phase}
                      playing={playing}
                      kind="upper"
                    />
                    <Voice
                      count={staff.lower}
                      phase={phase}
                      playing={playing}
                      kind="lower"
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

export function IndependenceRail({ staffs, selectedId, onAdd, onApplyPreset }: RailProps) {
  const selected = staffs.find((s) => s.id === selectedId) ?? staffs[0];
  return (
    <div className="legend-panel indep-rail">
      <span className="field-label">Staffs</span>
      <p className="legend-note">
        Each staff is one independence grid. The upper and lower counts share the bar and realign at the next downbeat. Sound follows the staff marked Sound.
      </p>
      {selected && (
        <p className="lcm-note">
          Sounding <strong>{selected.upper}:{selected.lower}</strong>
        </p>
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
  count,
  phase,
  playing,
  kind,
}: {
  count: number;
  phase: number;
  playing: boolean;
  kind: 'upper' | 'lower';
}) {
  const top = kind === 'upper' ? 23 : 67;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const at = i / count;
        const dist = Math.min(Math.abs(phase - at), 1 - Math.abs(phase - at));
        const hot = playing && dist < 0.45 / count;
        return (
          <span
            key={i}
            className={hot ? `indep-note is-${kind} is-hot` : `indep-note is-${kind}`}
            style={{ left: trackX(at), top }}
          >
            {i + 1}
          </span>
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
