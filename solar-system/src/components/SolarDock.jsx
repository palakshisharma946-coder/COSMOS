import { PLANETS, SUN_DATA } from '../data/solarSystemData.js';

/**
 * Clean bottom planet navigation & visual/audio toggles.
 * (Play/Pause & time speeds live exclusively inside COSMIC TIME MACHINE.)
 */
export default function SolarDock({
  selectedId,
  hoveredId,
  showOrbits,
  soundEnabled,
  onSelect,
  onHover,
  onToggleOrbits,
  onToggleSound,
}) {
  const renderBodyButton = (body) => {
    const active = selectedId === body.id;
    const hovered = hoveredId === body.id && !active;
    return (
      <button
        key={body.id}
        type="button"
        className={`dock-body-btn${active ? ' is-active' : ''}${hovered ? ' is-hovered' : ''}`}
        onClick={() => onSelect(active ? null : body.id)}
        onMouseEnter={() => onHover?.(body.id)}
        onMouseLeave={() => onHover?.((curr) => (curr === body.id ? null : curr))}
        aria-pressed={active}
        title={body.name}
      >
        <span
          className="dock-body-dot"
          style={{
            backgroundColor: body.accent,
            boxShadow: active || hovered ? `0 0 11px ${body.accent}` : 'none',
          }}
        />
        <span className="dock-body-label">{body.shortName}</span>
        {active && (
          <span
            className="dock-active-indicator"
            style={{ backgroundColor: body.accent, boxShadow: `0 0 8px ${body.accent}` }}
            aria-hidden="true"
          />
        )}
      </button>
    );
  };

  return (
    <nav className="solar-dock" aria-label="Solar System navigation and controls">
      <div className="dock-bodies" role="group" aria-label="Celestial bodies">
        {renderBodyButton(SUN_DATA)}
        <span className="dock-mini-divider" aria-hidden="true" />
        {PLANETS.map(renderBodyButton)}
      </div>

      <div className="dock-divider" aria-hidden="true" />

      <div className="dock-actions">
        <button
          type="button"
          className={`dock-action-btn${showOrbits ? ' is-active' : ''}`}
          onClick={onToggleOrbits}
          aria-pressed={showOrbits}
          title="Toggle orbital rings"
        >
          Orbits
        </button>

        <button
          type="button"
          className={`dock-action-btn dock-sound-btn${soundEnabled ? ' is-active' : ''}`}
          onClick={onToggleSound}
          aria-pressed={soundEnabled}
          aria-label={soundEnabled ? 'Mute cosmic audio' : 'Enable cosmic audio'}
          title={soundEnabled ? 'Mute cosmic audio' : 'Enable cosmic audio'}
        >
          <span className={`sound-bars${soundEnabled ? ' is-playing' : ''}`} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>{soundEnabled ? 'Audio' : 'Muted'}</span>
        </button>
      </div>
    </nav>
  );
}
