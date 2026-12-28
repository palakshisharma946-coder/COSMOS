import {
  INITIAL_SIM_DAYS,
  MAX_SIM_DAYS,
  MIN_SIM_DAYS,
  TIME_SPEEDS,
  simDaysToDateString,
  simDaysToProgress,
} from '../utils/timeMachine.js';

/**
 * COSMIC TIME MACHINE — Sleek translucent timeline controller anchored above
 * the planet dock in Solar System View. Smoothly slides away during Planet
 * Exploration Mode and restores on return.
 */
export default function TimeMachinePanel({
  hidden = false,
  paused = false,
  speedId = 'month',
  dateDisplayRef,
  sliderRef,
  sliderFillRef,
  onTogglePause,
  onReset,
  onChangeSpeed,
  onScrubStart,
  onScrubChange,
  onScrubEnd,
}) {
  const initialDate = simDaysToDateString(INITIAL_SIM_DAYS);
  const initialPct = simDaysToProgress(INITIAL_SIM_DAYS);

  return (
    <section
      className={`time-machine${hidden ? ' is-hidden' : ''}${!paused ? ' is-playing' : ''}`}
      aria-label="Cosmic Time Machine"
      aria-hidden={hidden}
    >
      <div className="tm-header">
        <div className="tm-title-wrap">
          <span className="tm-title-dot" aria-hidden="true" />
          <h2 className="tm-title">COSMIC TIME MACHINE</h2>
          <span
            className="tm-model-note"
            title="Simplified circular orbital approximation referenced to Jan 01, 2026 UTC — not a long-term precision ephemeris."
          >
            Simplified Model
          </span>
        </div>

        <div className="tm-date-wrap" aria-live="off">
          <span className="tm-date-label">SIM DATE</span>
          <span ref={dateDisplayRef} className="tm-date-value">
            {initialDate}
          </span>
        </div>
      </div>

      <div className="tm-slider-wrap">
        <span className="tm-year-bound">1900</span>
        <div className="tm-track-container">
          <div className="tm-track-bg">
            <div
              ref={sliderFillRef}
              className="tm-track-fill"
              style={{ width: `${initialPct.toFixed(2)}%` }}
            />
          </div>
          <span
            className="tm-epoch-tick"
            style={{ left: `${initialPct.toFixed(2)}%` }}
            title="Reference Epoch: Jan 01, 2026"
            aria-hidden="true"
          />
          <input
            ref={sliderRef}
            type="range"
            className="tm-slider"
            min={Math.round(MIN_SIM_DAYS)}
            max={Math.round(MAX_SIM_DAYS)}
            step={1}
            defaultValue={INITIAL_SIM_DAYS}
            aria-label="Simulation timeline from 1900 to 2200"
            onPointerDown={onScrubStart}
            onPointerUp={onScrubEnd}
            onPointerCancel={onScrubEnd}
            onBlur={onScrubEnd}
            onChange={(e) => onScrubChange(Number(e.target.value))}
          />
        </div>
        <span className="tm-year-bound">2200</span>
      </div>

      <div className="tm-controls">
        <div className="tm-transport">
          <button
            type="button"
            className={`tm-btn tm-play-btn${!paused ? ' is-active' : ''}`}
            onClick={onTogglePause}
            aria-label={paused ? 'Play time simulation' : 'Pause time simulation'}
            title={paused ? 'Play (Space)' : 'Pause (Space)'}
          >
            {paused ? 'Play' : 'Pause'}
          </button>
          <button
            type="button"
            className="tm-btn"
            onClick={onReset}
            title="Reset to Jan 01, 2026 reference epoch"
          >
            Reset Time
          </button>
        </div>

        <div className="tm-speeds" role="group" aria-label="Time simulation speed">
          {TIME_SPEEDS.map((spd) => (
            <button
              key={spd.id}
              type="button"
              className={`tm-speed-btn${speedId === spd.id ? ' is-active' : ''}`}
              onClick={() => onChangeSpeed(spd.id)}
              title={spd.label}
              aria-pressed={speedId === spd.id}
            >
              {spd.shortLabel}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

