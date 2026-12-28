import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import SpaceScene from './components/SpaceScene.jsx';
import PlanetInfoPanel from './components/PlanetInfoPanel.jsx';
import SolarDock from './components/SolarDock.jsx';
import TimeMachinePanel from './components/TimeMachinePanel.jsx';
import SpaceErrorBoundary from './components/SpaceErrorBoundary.jsx';
import { ALL_BODIES, getBodyById } from './data/solarSystemData.js';
import { cosmicAudio } from './utils/cosmicAudio.js';
import {
  DEFAULT_SPEED_ID,
  INITIAL_SIM_DAYS,
  clampSimDays,
  getSpeedById,
  simDaysToDateString,
  simDaysToProgress,
} from './utils/timeMachine.js';

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [paused, setPaused] = useState(false);
  const [speedId, setSpeedId] = useState(DEFAULT_SPEED_ID);
  const [showOrbits, setShowOrbits] = useState(true);
  // Always starts muted; remembers explicit session toggle choice via sessionStorage
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [alignment, setAlignment] = useState(null);

  // Unified simulation clock refs (zero React re-renders per animation frame)
  const positionsRef = useRef({});
  const hoverLabelRef = useRef(null);
  const selectedIdRef = useRef(null);
  const targetDaysRef = useRef(INITIAL_SIM_DAYS);
  const visualDaysRef = useRef(INITIAL_SIM_DAYS);
  const isScrubbingRef = useRef(false);
  const dateDisplayRef = useRef(null);
  const sliderRef = useRef(null);
  const sliderFillRef = useRef(null);

  const reducedMotion = usePrefersReducedMotion();
  const activeSpeed = useMemo(() => getSpeedById(speedId), [speedId]);
  const alignedIds = useMemo(
    () => (alignment ? new Set(alignment.planets.map((p) => p.id)) : null),
    [alignment]
  );

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const selectedBody = getBodyById(selectedId);
  const hoveredBody = getBodyById(hoveredId);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      cosmicAudio.setEnabled(next);
      return next;
    });
  }, []);

  const panelSfxTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      cosmicAudio.setEnabled(false, { persist: false });
      if (panelSfxTimerRef.current) clearTimeout(panelSfxTimerRef.current);
    };
  }, []);

  const handleSelect = useCallback((id) => {
    const prevId = selectedIdRef.current;
    setHoveredId(null);
    setSelectedId(id);

    if (panelSfxTimerRef.current) {
      clearTimeout(panelSfxTimerRef.current);
      panelSfxTimerRef.current = null;
    }

    if (!id) {
      if (prevId) {
        cosmicAudio.playReturnOverview();
        cosmicAudio.playPanelClose();
      }
      return;
    }

    cosmicAudio.playSelectPlanet(id);
    if (!prevId) {
      cosmicAudio.playEnterExploration();
      // Gently stagger glass shimmer so it aligns with the drawer glide
      panelSfxTimerRef.current = window.setTimeout(() => {
        cosmicAudio.playPanelOpen();
        panelSfxTimerRef.current = null;
      }, 140);
    } else if (prevId !== id) {
      cosmicAudio.playNavClick();
    }
  }, []);

  const handleClose = useCallback(() => {
    const hadSelection = Boolean(selectedIdRef.current);
    setHoveredId(null);
    setSelectedId(null);
    if (hadSelection) {
      cosmicAudio.playReturnOverview();
      cosmicAudio.playPanelClose();
    }
  }, []);

  const handleTogglePause = useCallback(() => {
    cosmicAudio.playNavClick();
    setPaused((p) => !p);
  }, []);

  const handleChangeSpeed = useCallback((nextSpeedId) => {
    cosmicAudio.playNavClick();
    setSpeedId(nextSpeedId);
  }, []);

  const handleToggleOrbits = useCallback(() => {
    cosmicAudio.playNavClick();
    setShowOrbits((v) => !v);
  }, []);

  const handleResetTime = useCallback(() => {
    cosmicAudio.playNavClick();
    targetDaysRef.current = INITIAL_SIM_DAYS;
    if (dateDisplayRef.current) {
      dateDisplayRef.current.textContent = simDaysToDateString(INITIAL_SIM_DAYS);
    }
    if (sliderRef.current) {
      sliderRef.current.value = String(INITIAL_SIM_DAYS);
    }
    if (sliderFillRef.current) {
      sliderFillRef.current.style.width = `${simDaysToProgress(INITIAL_SIM_DAYS).toFixed(2)}%`;
    }
  }, []);

  const handleScrubStart = useCallback(() => {
    isScrubbingRef.current = true;
  }, []);

  const handleScrubChange = useCallback((days) => {
    const clamped = clampSimDays(days);
    targetDaysRef.current = clamped;
    if (dateDisplayRef.current) {
      dateDisplayRef.current.textContent = simDaysToDateString(clamped);
    }
    if (sliderFillRef.current) {
      sliderFillRef.current.style.width = `${simDaysToProgress(clamped).toFixed(2)}%`;
    }
  }, []);

  const handleScrubEnd = useCallback(() => {
    isScrubbingRef.current = false;
  }, []);

  // Ensure scrubbing always releases cleanly even if pointer leaves the slider
  useEffect(() => {
    window.addEventListener('pointerup', handleScrubEnd);
    window.addEventListener('pointercancel', handleScrubEnd);
    return () => {
      window.removeEventListener('pointerup', handleScrubEnd);
      window.removeEventListener('pointercancel', handleScrubEnd);
    };
  }, [handleScrubEnd]);

  const handleReachBoundary = useCallback(() => {
    setPaused(true);
  }, []);

  const handleInspectAlignment = useCallback(() => {
    cosmicAudio.playNavClick();
    setPaused(true);
  }, []);

  // Update pointer cursor cleanly on hover
  useEffect(() => {
    document.body.style.cursor = hoveredId ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hoveredId]);

  // Keyboard shortcuts: Escape (overview), Space (pause/play), ArrowLeft/Right (cycle planets)
  useEffect(() => {
    const onKeyDown = (event) => {
      // Avoid intercepting arrows while the user scrubs the timeline range input
      const tag = event.target?.tagName;
      if (tag === 'INPUT' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        return;
      }

      if (event.key === 'Escape') {
        handleClose();
      } else if (event.key === ' ') {
        event.preventDefault();
        handleTogglePause();
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        const current = selectedIdRef.current;
        const nextId = !current
          ? 'sun'
          : ALL_BODIES[
              (ALL_BODIES.findIndex((b) => b.id === current) +
                (event.key === 'ArrowRight' ? 1 : -1) +
                ALL_BODIES.length) %
                ALL_BODIES.length
            ].id;
        handleSelect(nextId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, handleSelect, handleTogglePause]);

  const viewMode = selectedId ? 'explore' : 'solar-system';
  const statusLabel = selectedBody
    ? `EXPLORING / ${selectedBody.shortName.toUpperCase()}`
    : paused
      ? 'SOLAR SYSTEM / PAUSED'
      : 'SOLAR SYSTEM / LIVE';

  return (
    <SpaceErrorBoundary>
      <main
        className={`cosmos-space-root view-${viewMode}${ready ? ' is-ready' : ''}`}
        aria-label="COSMOS 3D Solar System"
      >
        <Canvas
          dpr={[1, 2]}
          camera={{ fov: 50, near: 0.1, far: 1200, position: [0, 96, 170] }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          onPointerMissed={() => {
            if (selectedId) handleClose();
          }}
          onCreated={({ gl }) => {
            gl.setClearColor('#000000', 1);
            requestAnimationFrame(() => setReady(true));
          }}
        >
          <SpaceScene
            positionsRef={positionsRef}
            hoverLabelRef={hoverLabelRef}
            targetDaysRef={targetDaysRef}
            visualDaysRef={visualDaysRef}
            isScrubbingRef={isScrubbingRef}
            dateDisplayRef={dateDisplayRef}
            sliderRef={sliderRef}
            sliderFillRef={sliderFillRef}
            daysPerSec={activeSpeed.daysPerSec}
            selectedId={selectedId}
            hoveredId={hoveredId}
            alignedIds={alignedIds}
            paused={paused}
            showOrbits={showOrbits}
            onSelect={handleSelect}
            onHover={setHoveredId}
            onAlignmentChange={setAlignment}
            onReachBoundary={handleReachBoundary}
            reducedMotion={reducedMotion}
          />
        </Canvas>

        {/* Top-Left HUD: Minimal COSMOS mark or Back navigation in Exploration Mode */}
        <header className="hud-top-left">
          <button
            type="button"
            className={`cosmos-brand${selectedId ? ' is-hidden' : ''}`}
            onClick={handleClose}
            tabIndex={selectedId ? -1 : 0}
            aria-hidden={Boolean(selectedId)}
            title="Solar System overview"
          >
            <svg
              className="cosmos-logo-mark"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="2.6" fill="currentColor" />
              <ellipse
                cx="12"
                cy="12"
                rx="10"
                ry="4.2"
                transform="rotate(-24 12 12)"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
            </svg>
            <span className="cosmos-wordmark">COSMOS</span>
          </button>

          <button
            type="button"
            className={`back-to-system-btn${selectedId ? ' is-visible' : ''}`}
            onClick={handleClose}
            tabIndex={selectedId ? 0 : -1}
            aria-hidden={!selectedId}
            aria-label="Back to Solar System view"
          >
            ← BACK TO SOLAR SYSTEM
          </button>
        </header>

        {/* Subtle planetary alignment notification (only for genuine tight alignments) */}
        <div
          className={`alignment-toast${alignment && !selectedId ? ' is-visible' : ''}`}
          role="status"
          aria-live="polite"
        >
          {alignment && (
            <>
              <div className="alignment-main">
                <span className="alignment-label">{alignment.label}</span>
                <span className="alignment-span">within {alignment.spanDeg}°</span>
              </div>
              <div className="alignment-planets">
                {alignment.planets.map((p) => (
                  <span key={p.id} className="alignment-planet-chip">
                    <span
                      className="alignment-chip-dot"
                      style={{
                        backgroundColor: p.accent,
                        boxShadow: `0 0 8px ${p.accent}`,
                      }}
                    />
                    {p.name}
                  </span>
                ))}
              </div>
              {!paused && (
                <button
                  type="button"
                  className="alignment-pause-btn"
                  onClick={handleInspectAlignment}
                >
                  Pause to Inspect
                </button>
              )}
            </>
          )}
        </div>

        {/* Top-Right HUD: Subtle live status indicator & replay intro link */}
        <div className="hud-top-right">
          <div
            className={`hud-status${paused && !selectedId ? ' is-paused' : ''}`}
            role="status"
            aria-live="polite"
          >
            <span
              className="hud-status-dot"
              style={
                selectedBody
                  ? {
                      backgroundColor: selectedBody.accent,
                      boxShadow: `0 0 10px ${selectedBody.accent}`,
                    }
                  : undefined
              }
              aria-hidden="true"
            />
            <span className="hud-status-text">{statusLabel}</span>
          </div>

          <a className="hud-nav-link" href="../index.html" title="Replay cinematic intro">
            Intro
          </a>
        </div>

        {/* World-tracked planet hover identification label (updated directly at 60fps) */}
        <div ref={hoverLabelRef} className="planet-hover-label" aria-hidden="true">
          {hoveredBody && hoveredId !== selectedId && (
            <>
              <div className="planet-hover-card">
                <span
                  className="hover-dot"
                  style={{
                    backgroundColor: hoveredBody.accent,
                    boxShadow: `0 0 10px ${hoveredBody.accent}`,
                  }}
                />
                <div className="planet-hover-meta">
                  <span className="planet-hover-name">{hoveredBody.name}</span>
                  <span className="planet-hover-type">{hoveredBody.classification}</span>
                </div>
              </div>
              <span
                className="planet-hover-stem"
                style={{
                  background: `linear-gradient(to bottom, ${hoveredBody.accent}, transparent)`,
                }}
              />
            </>
          )}
        </div>

        {/* Minimal bottom-left control guide (hidden in exploration mode & small screens) */}
        <div
          className={`control-guide${selectedId ? ' is-hidden' : ''}`}
          aria-hidden={Boolean(selectedId)}
        >
          <span className="guide-item">
            <kbd className="guide-key">Drag</kbd> Rotate
          </span>
          <span className="guide-sep" aria-hidden="true" />
          <span className="guide-item">
            <kbd className="guide-key">Scroll</kbd> Zoom
          </span>
          <span className="guide-sep" aria-hidden="true" />
          <span className="guide-item">
            <kbd className="guide-key">Click</kbd> Explore
          </span>
        </div>

        {/* Sleek right-side planet/Sun inspector drawer */}
        <PlanetInfoPanel
          body={selectedBody}
          onClose={handleClose}
          onSelect={handleSelect}
        />

        {/* COSMIC TIME MACHINE (slides away cleanly during Planet Exploration Mode) */}
        <TimeMachinePanel
          hidden={Boolean(selectedId)}
          paused={paused}
          speedId={speedId}
          dateDisplayRef={dateDisplayRef}
          sliderRef={sliderRef}
          sliderFillRef={sliderFillRef}
          onTogglePause={handleTogglePause}
          onReset={handleResetTime}
          onChangeSpeed={handleChangeSpeed}
          onScrubStart={handleScrubStart}
          onScrubChange={handleScrubChange}
          onScrubEnd={handleScrubEnd}
        />

        {/* Bottom planet selector & visual/audio dock */}
        <SolarDock
          selectedId={selectedId}
          hoveredId={hoveredId}
          showOrbits={showOrbits}
          soundEnabled={soundEnabled}
          onSelect={handleSelect}
          onHover={setHoveredId}
          onToggleOrbits={handleToggleOrbits}
          onToggleSound={handleToggleSound}
        />
      </main>
    </SpaceErrorBoundary>
  );
}
