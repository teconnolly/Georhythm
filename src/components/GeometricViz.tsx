import { useEffect, useRef } from 'react';

const LAYER_COLORS = ['#c4a574', '#3d8b8b', '#d4785a', '#7a9e7e'];

type Props = {
  layers: number[];
  phase: number;
  playing: boolean;
  mode: 'polyrhythm' | 'polymeter';
  /** Optional world-rhythm step pattern for ring accents */
  pattern?: number[] | null;
  label?: string;
};

function polygonPoints(
  cx: number,
  cy: number,
  r: number,
  sides: number,
  rotation = -Math.PI / 2,
): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2;
    pts.push(`${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`);
  }
  return pts.join(' ');
}

export function GeometricViz({
  layers,
  phase,
  playing,
  mode,
  pattern,
  label,
}: Props) {
  const sweepRef = useRef<SVGGElement>(null);
  const glowRefs = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    const g = (x: number, y: number): number => (y === 0 ? x : g(y, x % y));
    const lcmVal = layers.reduce((a, b) => (a * b) / g(a, b), 1);

    glowRefs.current.forEach((el) => {
      if (!el) return;
      const layer = Number(el.dataset.layer);
      const node = Number(el.dataset.node);
      const count = layers[layer] || 1;
      const nodePhase = mode === 'polymeter' ? node / lcmVal : node / count;
      const dist = Math.min(
        Math.abs(phase - nodePhase),
        1 - Math.abs(phase - nodePhase),
      );
      const hot = playing && dist < 0.04;
      el.style.transform = hot ? 'scale(1.55)' : 'scale(1)';
      el.style.opacity = hot ? '1' : el.dataset.baseOpacity || '0.85';
    });
  }, [phase, layers, playing, mode]);

  const size = 420;
  const cx = size / 2;
  const cy = size / 2;
  const safeLayers = (layers.length ? layers : [4]).map((n) =>
    Math.max(1, Math.min(21, Math.round(n))),
  );

  // Polymeter: show nodes at each pulse around LCM ring for each layer's accents
  const lcm =
    mode === 'polymeter'
      ? safeLayers.reduce((a, b) => {
          const g = (x: number, y: number): number => (y === 0 ? x : g(y, x % y));
          return (a * b) / g(a, b);
        }, 1)
      : 1;

  const sweepAngle = phase * Math.PI * 2 - Math.PI / 2;
  const sweepR = 38 + safeLayers.length * 48;

  return (
    <div className="viz-wrap" aria-hidden={!label}>
      <svg
        className="viz-svg"
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={label || 'Rhythm geometry'}
      >
        <defs>
          <radialGradient id="viz-glow" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="rgba(196,165,116,0.18)" />
            <stop offset="55%" stopColor="rgba(61,139,139,0.06)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
          <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx={cx} cy={cy} r={size * 0.46} fill="url(#viz-glow)" />

        {/* Outer guide ring */}
        <circle
          cx={cx}
          cy={cy}
          r={sweepR + 8}
          fill="none"
          stroke="rgba(244,236,220,0.08)"
          strokeWidth="1"
        />

        {safeLayers.map((div, layer) => {
          const r = 56 + layer * 52;
          const color = LAYER_COLORS[layer % LAYER_COLORS.length];
          const sides = mode === 'polymeter' ? Math.min(div, 21) : Math.min(div, 21);

          return (
            <g key={`layer-${layer}-${div}`}>
              {/* Polygon / circle geometry */}
              {sides >= 3 ? (
                <polygon
                  points={polygonPoints(cx, cy, r, sides)}
                  fill="none"
                  stroke={color}
                  strokeOpacity={0.35}
                  strokeWidth="1.25"
                  className={playing ? 'poly-spin' : undefined}
                  style={
                    playing
                      ? {
                          transformOrigin: `${cx}px ${cy}px`,
                          animationDuration: `${8 + layer * 3}s`,
                          animationDirection: layer % 2 ? 'reverse' : 'normal',
                        }
                      : undefined
                  }
                />
              ) : (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={color}
                  strokeOpacity={0.35}
                  strokeWidth="1.25"
                />
              )}

              {/* Track ring */}
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={color}
                strokeOpacity={0.15}
                strokeWidth="1"
                strokeDasharray="2 6"
              />

              {/* Nodes */}
              {mode === 'polymeter'
                ? Array.from({ length: lcm }, (_, i) => {
                    const isAccent = i % div === 0;
                    const showSubs = lcm <= 36;
                    if (!isAccent) {
                      if (!showSubs) return null;
                      const a = -Math.PI / 2 + (i / lcm) * Math.PI * 2;
                      return (
                        <circle
                          key={`pm-${layer}-${i}`}
                          cx={cx + Math.cos(a) * r}
                          cy={cy + Math.sin(a) * r}
                          r={2}
                          fill={color}
                          opacity={0.18}
                        />
                      );
                    }
                    const a = -Math.PI / 2 + (i / lcm) * Math.PI * 2;
                    const idx = layer * 512 + i;
                    return (
                      <circle
                        key={`pm-a-${layer}-${i}`}
                        ref={(el) => {
                          glowRefs.current[idx] = el;
                        }}
                        data-layer={layer}
                        data-node={i}
                        data-base-opacity="0.9"
                        cx={cx + Math.cos(a) * r}
                        cy={cy + Math.sin(a) * r}
                        r={6}
                        fill={color}
                        opacity={0.9}
                        filter="url(#soft)"
                        style={{
                          transformOrigin: `${cx + Math.cos(a) * r}px ${cy + Math.sin(a) * r}px`,
                          transition: 'transform 80ms ease, opacity 80ms ease',
                        }}
                      />
                    );
                  })
                : Array.from({ length: div }, (_, i) => {
                    const a = -Math.PI / 2 + (i / div) * Math.PI * 2;
                    const idx = layer * 64 + i;
                    const pat =
                      pattern && layer === 0 ? pattern[i % pattern.length] : null;
                    const active = pat == null ? true : pat > 0;
                    const accent = pat == null ? i === 0 : pat >= 2;
                    if (!active) {
                      return (
                        <circle
                          key={`rest-${layer}-${i}`}
                          cx={cx + Math.cos(a) * r}
                          cy={cy + Math.sin(a) * r}
                          r={3}
                          fill="none"
                          stroke={color}
                          strokeOpacity={0.35}
                        />
                      );
                    }
                    return (
                      <circle
                        key={`n-${layer}-${i}`}
                        ref={(el) => {
                          glowRefs.current[idx] = el;
                        }}
                        data-layer={layer}
                        data-node={i}
                        data-base-opacity={accent ? '1' : '0.75'}
                        cx={cx + Math.cos(a) * r}
                        cy={cy + Math.sin(a) * r}
                        r={accent ? 7 : 5}
                        fill={color}
                        opacity={accent ? 1 : 0.75}
                        filter="url(#soft)"
                        style={{
                          transformOrigin: `${cx + Math.cos(a) * r}px ${cy + Math.sin(a) * r}px`,
                          transition: 'transform 80ms ease, opacity 80ms ease',
                        }}
                      />
                    );
                  })}
            </g>
          );
        })}

        {/* Sweep arm */}
        <g
          ref={sweepRef}
          style={{
            transformOrigin: `${cx}px ${cy}px`,
            transform: `rotate(${(sweepAngle * 180) / Math.PI + 90}deg)`,
            transition: playing ? 'none' : 'transform 200ms ease',
          }}
        >
          <line
            x1={cx}
            y1={cy}
            x2={cx}
            y2={cy - sweepR}
            stroke="rgba(244,236,220,0.55)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx={cx} cy={cy - sweepR} r={4} fill="#f4ecdc" opacity={0.9} />
        </g>

        {/* Center hub */}
        <circle cx={cx} cy={cy} r={18} fill="#12151c" stroke="rgba(196,165,116,0.5)" />
        <circle
          cx={cx}
          cy={cy}
          r={6}
          fill={playing ? '#c4a574' : 'rgba(196,165,116,0.35)'}
          className={playing ? 'hub-pulse' : undefined}
        />
      </svg>
    </div>
  );
}
