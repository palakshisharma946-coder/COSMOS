import { ALL_BODIES } from '../data/solarSystemData.js';

/**
 * Refined translucent glass inspector panel shown only in Planet Exploration
 * Mode. Organized into clean scannable sections with subtle dividers and smooth
 * cross-fade transitions when switching planets.
 */
export default function PlanetInfoPanel({ body, onClose, onSelect }) {
  const index = body ? ALL_BODIES.findIndex((b) => b.id === body.id) : -1;
  const prevBody =
    index >= 0 ? ALL_BODIES[(index - 1 + ALL_BODIES.length) % ALL_BODIES.length] : null;
  const nextBody = index >= 0 ? ALL_BODIES[(index + 1) % ALL_BODIES.length] : null;
  const indexLabel =
    index === 0 ? 'STAR' : index > 0 ? `${String(index).padStart(2, '0')} / 08` : '';

  return (
    <aside
      className={`info-panel${body ? ' is-open' : ''}`}
      aria-label={body ? `${body.name} information` : 'Planet information'}
      aria-hidden={!body}
    >
      {body && (
        <div key={body.id} className="info-panel-inner">
          <header className="info-panel-header">
            <div className="info-eyebrow">
              <span
                className="info-accent-dot"
                style={{
                  backgroundColor: body.accent,
                  boxShadow: `0 0 12px ${body.accent}`,
                }}
              />
              <span>{body.classification}</span>
            </div>
            <div className="info-header-right">
              <span className="info-index">{indexLabel}</span>
              <button
                type="button"
                className="info-close-btn"
                onClick={onClose}
                aria-label="Return to Solar System overview"
              >
                ×
              </button>
            </div>
          </header>

          <h2 className="info-title">{body.name}</h2>
          <p className="info-description">{body.description}</p>

          <section className="info-section" aria-label="Telemetry">
            <span className="info-section-title">Orbital & Physical Data</span>
            <div className="info-stats-grid">
              {body.stats.map((stat) => (
                <div key={stat.label} className="info-stat">
                  <span className="info-stat-label">{stat.label}</span>
                  <span className="info-stat-value">{stat.value}</span>
                </div>
              ))}
            </div>
          </section>

          {body.atmosphere && (
            <section className="info-section" aria-label="Atmosphere">
              <span className="info-section-title">Atmosphere</span>
              <div
                className="info-atmosphere"
                style={{ borderLeftColor: body.accent }}
              >
                <p className="info-atmosphere-text">{body.atmosphere}</p>
              </div>
            </section>
          )}

          <section className="info-section" aria-label="Notable observations">
            <span className="info-section-title">Key Observations</span>
            <div className="info-facts">
              {body.facts.map((fact) => (
                <p key={fact} className="info-fact">
                  {fact}
                </p>
              ))}
            </div>
          </section>

          <footer className="info-nav">
            <button
              type="button"
              className="info-nav-btn"
              onClick={() => prevBody && onSelect(prevBody.id)}
            >
              ← {prevBody?.shortName}
            </button>
            <button
              type="button"
              className="info-nav-btn info-nav-overview"
              onClick={onClose}
            >
              Overview
            </button>
            <button
              type="button"
              className="info-nav-btn"
              onClick={() => nextBody && onSelect(nextBody.id)}
            >
              {nextBody?.shortName} →
            </button>
          </footer>
        </div>
      )}
    </aside>
  );
}
