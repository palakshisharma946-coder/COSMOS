import MidnightAtmosphere from './MidnightAtmosphere.jsx';
import Starfield from './Starfield.jsx';
import CosmicParticles from './CosmicParticles.jsx';
import ShootingStars from './ShootingStars.jsx';
import Sun from './Sun.jsx';
import SolarSystem from './SolarSystem.jsx';
import CameraRig from './CameraRig.jsx';
import HoverLabelTracker from './HoverLabelTracker.jsx';

/**
 * Full COSMOS 3D universe with unified Cosmic Time Machine clock.
 */
export default function SpaceScene({
  positionsRef,
  hoverLabelRef,
  targetDaysRef,
  visualDaysRef,
  isScrubbingRef,
  dateDisplayRef,
  sliderRef,
  sliderFillRef,
  daysPerSec = 30.4375,
  selectedId = null,
  hoveredId = null,
  alignedIds = null,
  paused = false,
  showOrbits = true,
  onSelect,
  onHover,
  onAlignmentChange,
  onReachBoundary,
  reducedMotion = false,
}) {
  return (
    <>
      <color attach="background" args={['#000000']} />
      <fogExp2 attach="fog" args={['#02030c', 0.00072]} />

      <MidnightAtmosphere />
      <Starfield reducedMotion={reducedMotion} />
      <CosmicParticles count={340} reducedMotion={reducedMotion} />
      <ShootingStars reducedMotion={reducedMotion} />

      <Sun
        radius={6.2}
        visible={!selectedId || selectedId === 'sun'}
        onSelect={onSelect}
        onHover={onHover}
        reducedMotion={reducedMotion}
      />

      <SolarSystem
        positionsRef={positionsRef}
        targetDaysRef={targetDaysRef}
        visualDaysRef={visualDaysRef}
        isScrubbingRef={isScrubbingRef}
        dateDisplayRef={dateDisplayRef}
        sliderRef={sliderRef}
        sliderFillRef={sliderFillRef}
        daysPerSec={daysPerSec}
        selectedId={selectedId}
        hoveredId={hoveredId}
        alignedIds={alignedIds}
        paused={paused}
        showOrbits={showOrbits}
        onSelect={onSelect}
        onHover={onHover}
        onAlignmentChange={onAlignmentChange}
        onReachBoundary={onReachBoundary}
        reducedMotion={reducedMotion}
      />

      <CameraRig
        selectedId={selectedId}
        positionsRef={positionsRef}
        onClearSelection={onSelect}
        reducedMotion={reducedMotion}
      />

      <HoverLabelTracker
        hoveredId={hoveredId}
        selectedId={selectedId}
        positionsRef={positionsRef}
        labelRef={hoverLabelRef}
      />
    </>
  );
}
