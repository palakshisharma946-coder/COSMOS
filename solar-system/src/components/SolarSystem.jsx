import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { PLANETS } from '../data/solarSystemData.js';
import {
  MAX_SIM_DAYS,
  MIN_SIM_DAYS,
  clampSimDays,
  detectPlanetaryAlignment,
  getPlanetAngleForDay,
  simDaysToDateString,
  simDaysToProgress,
} from '../utils/timeMachine.js';
import OrbitPath from './OrbitPath.jsx';
import Planet from './Planet.jsx';
import AsteroidBelt from './AsteroidBelt.jsx';

/**
 * Single centralized simulation clock driving the entire COSMIC TIME MACHINE:
 * - Advances or smoothly scrubs `simDays` (zero conflicting animation loops)
 * - Updates every planet's exact angle from its sidereal orbital period
 * - Updates the date display & slider DOM directly (zero React re-renders/frame)
 * - Detects notable heliocentric planetary alignments at ~4 Hz
 */
export default function SolarSystem({
  positionsRef,
  targetDaysRef,
  visualDaysRef,
  isScrubbingRef,
  dateDisplayRef,
  sliderRef,
  sliderFillRef,
  daysPerSec = 30.4375,
  paused = false,
  selectedId = null,
  hoveredId = null,
  alignedIds = null,
  showOrbits = true,
  onSelect,
  onHover,
  onAlignmentChange,
  onReachBoundary,
  reducedMotion = false,
}) {
  // Exact closed-form angle map synchronized with every planet & orbit trail
  const anglesRef = useRef(
    Object.fromEntries(
      PLANETS.map((planet) => [
        planet.id,
        getPlanetAngleForDay(planet, visualDaysRef?.current ?? 0),
      ])
    )
  );
  // Smooth watchable spin/asteroid factor (stays calm even at 100 Years/sec!)
  const spinFactorRef = useRef(paused ? 0 : 1);
  const lastUiSyncRef = useRef(0);
  const lastAlignCheckRef = useRef(0);
  const lastAlignKeyRef = useRef(null);
  const boundaryNotifiedRef = useRef(false);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const motion = reducedMotion ? 0.25 : 1.0;

    // 1. Advance target simulation day when playing (unless user is dragging slider)
    if (!paused && !isScrubbingRef?.current && targetDaysRef) {
      const next = targetDaysRef.current + daysPerSec * dt * motion;
      const clamped = clampSimDays(next);
      targetDaysRef.current = clamped;

      if (clamped === MAX_SIM_DAYS || clamped === MIN_SIM_DAYS) {
        if (!boundaryNotifiedRef.current) {
          boundaryNotifiedRef.current = true;
          onReachBoundary?.(clamped === MAX_SIM_DAYS ? 'max' : 'min');
        }
      } else {
        boundaryNotifiedRef.current = false;
      }
    }

    // 2. Smoothly glide visual simulation date toward target (buttery scrubbing & reset)
    if (visualDaysRef && targetDaysRef) {
      const diff = targetDaysRef.current - visualDaysRef.current;
      if (Math.abs(diff) > 0.0005) {
        const rate = isScrubbingRef?.current ? 16 : 9;
        visualDaysRef.current += diff * (1 - Math.exp(-rate * dt));
      } else {
        visualDaysRef.current = targetDaysRef.current;
      }
    }

    const currentDays = visualDaysRef ? visualDaysRef.current : 0;

    // 3. Recompute exact heliocentric longitude of all 8 planets from orbital periods
    for (let i = 0; i < PLANETS.length; i++) {
      const planet = PLANETS[i];
      anglesRef.current[planet.id] = getPlanetAngleForDay(planet, currentDays);
    }

    // 4. Keep planetary axial rotation & asteroid drift smooth and watchable at any speed
    const targetSpin = paused
      ? 0
      : Math.min(2.6, Math.max(0.45, Math.log10(Math.max(1, daysPerSec) + 1) * 0.72 + 0.35));
    spinFactorRef.current += (targetSpin - spinFactorRef.current) * (1 - Math.exp(-6 * dt));
    if (Math.abs(targetSpin - spinFactorRef.current) < 0.002) {
      spinFactorRef.current = targetSpin;
    }

    // 5. Direct DOM sync for date text & slider (throttled ~16 Hz, zero React re-renders!)
    const now = performance.now();
    if (now - lastUiSyncRef.current > 60) {
      lastUiSyncRef.current = now;
      if (dateDisplayRef?.current) {
        dateDisplayRef.current.textContent = simDaysToDateString(currentDays);
      }
      if (!isScrubbingRef?.current && sliderRef?.current) {
        sliderRef.current.value = String(Math.round(currentDays));
      }
      if (sliderFillRef?.current) {
        const pct = Math.max(0, Math.min(100, simDaysToProgress(currentDays)));
        sliderFillRef.current.style.width = `${pct.toFixed(2)}%`;
      }
    }

    // 6. Throttled honest planetary alignment detection (~4 Hz, updates state only on change)
    if (now - lastAlignCheckRef.current > 240) {
      lastAlignCheckRef.current = now;
      const alignment = detectPlanetaryAlignment(anglesRef.current);
      const nextKey = alignment ? alignment.key : null;
      if (nextKey !== lastAlignKeyRef.current) {
        lastAlignKeyRef.current = nextKey;
        onAlignmentChange?.(alignment);
      }
    }
  });

  const isExploring = Boolean(selectedId);

  return (
    <group name="solar-system-planets">
      {/* Subtle cool midnight fill so night sides retain readable 3D form */}
      <ambientLight color="#182c52" intensity={isExploring ? 0.42 : 0.32} />
      <hemisphereLight args={['#1d3868', '#050812', isExploring ? 0.28 : 0.22]} />

      <AsteroidBelt
        count={1100}
        innerRadius={33.8}
        outerRadius={36.8}
        effectiveSpeedRef={spinFactorRef}
        visible={!isExploring}
        reducedMotion={reducedMotion}
      />

      {PLANETS.map((planet) => {
        const isFocused = selectedId === planet.id;
        const isAligned = Boolean(alignedIds && alignedIds.has(planet.id));
        return (
          <group key={planet.id}>
            <OrbitPath
              planetId={planet.id}
              radius={planet.orbitRadius}
              initialAngle={planet.initialAngle}
              anglesRef={anglesRef}
              isActive={isFocused || hoveredId === planet.id || isAligned}
              visible={showOrbits && !isExploring}
            />
            <Planet
              planet={planet}
              positionsRef={positionsRef}
              anglesRef={anglesRef}
              effectiveSpeedRef={spinFactorRef}
              isFocused={isFocused}
              isHovered={hoveredId === planet.id}
              visible={!isExploring || isFocused}
              onSelect={onSelect}
              onHover={onHover}
              reducedMotion={reducedMotion}
            />
          </group>
        );
      })}
    </group>
  );
}
