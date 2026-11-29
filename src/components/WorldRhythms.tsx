import { useMemo, useState } from 'react';
import {
  TRADITIONS,
  WORLD_RHYTHMS,
  type WorldRhythm,
} from '../data/worldRhythms';

type Props = {
  selectedId: string | null;
  onSelect: (rhythm: WorldRhythm) => void;
};

export function WorldRhythms({ selectedId, onSelect }: Props) {
  const [tradition, setTradition] = useState<(typeof TRADITIONS)[number]>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WORLD_RHYTHMS.filter((r) => {
      if (tradition !== 'All' && r.tradition !== tradition) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        r.tags.some((t) => t.includes(q)) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [tradition, query]);

  return (
    <div className="world-panel">
      <div className="world-toolbar">
        <input
          className="search-input"
          type="search"
          placeholder="Search claves, talas, bells…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search world rhythms"
        />
        <div className="tradition-row" role="tablist" aria-label="Tradition filter">
          {TRADITIONS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tradition === t}
              className={tradition === t ? 'chip active' : 'chip'}
              onClick={() => setTradition(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <ul className="world-list">
        {filtered.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              className={selectedId === r.id ? 'world-item active' : 'world-item'}
              onClick={() => onSelect(r)}
            >
              <div className="world-item-top">
                <span className="world-name">{r.name}</span>
                <span className="world-meta">
                  {r.tradition} · {r.region}
                </span>
              </div>
              <p className="world-desc">{r.description}</p>
              <PatternStrip steps={r.steps} active={selectedId === r.id} />
            </button>
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="world-empty">No rhythms match that search.</li>
        )}
      </ul>
    </div>
  );
}

function PatternStrip({ steps, active }: { steps: number[]; active: boolean }) {
  return (
    <div className={`pattern-strip ${active ? 'active' : ''}`} aria-hidden>
      {steps.map((s, i) => (
        <span
          key={i}
          className={`pat-cell s${s}`}
          style={{ flex: steps.length > 20 ? '1 1 0' : undefined }}
        />
      ))}
    </div>
  );
}
