import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getBodyById } from '../data/solarSystemData.js';

const ENTRY_START = new THREE.Vector3(0, 96, 170);
const HOME_POSITION = new THREE.Vector3(0, 72, 126);
const ORIGIN = new THREE.Vector3(0, 0, 0);

// Reusable scratch vectors (zero allocations inside useFrame)
const desiredTarget = new THREE.Vector3();
const desiredCamPos = new THREE.Vector3();
const toSun = new THREE.Vector3();
const sideVec = new THREE.Vector3();
const upAxis = new THREE.Vector3(0, 1, 0);
const prevTrackedPos = new THREE.Vector3();
const deltaMove = new THREE.Vector3();

export default function CameraRig({
  selectedId = null,
  positionsRef,
  onClearSelection,
  reducedMotion = false,
}) {
  const controlsRef = useRef(null);
  const { camera, gl } = useThree();

  const isEnteringRef = useRef(!reducedMotion);
  const entryProgressRef = useRef(0);
  const isInteractingRef = useRef(false);
  const isGlidingRef = useRef(false);
  const idleTimerRef = useRef(0);
  const hasPrevPosRef = useRef(false);
  const prevSelectedRef = useRef(null);

  useEffect(() => {
    if (reducedMotion) {
      camera.position.copy(HOME_POSITION);
      isEnteringRef.current = false;
    } else {
      camera.position.copy(ENTRY_START);
    }
    if (controlsRef.current) {
      controlsRef.current.target.copy(ORIGIN);
      controlsRef.current.update();
    }
    camera.lookAt(ORIGIN);
  }, [camera, reducedMotion]);

  // Trigger smooth glide whenever selected body changes
  useEffect(() => {
    if (prevSelectedRef.current === selectedId) return;
    prevSelectedRef.current = selectedId;
    isEnteringRef.current = false;
    isGlidingRef.current = true;
    hasPrevPosRef.current = false;
  }, [selectedId]);

  // Double-click returns smoothly to the elevated full Solar System overview
  useEffect(() => {
    const domElement = gl.domElement;
    const handleDoubleClick = () => {
      if (selectedId) {
        onClearSelection?.(null);
      } else {
        isEnteringRef.current = false;
        isGlidingRef.current = true;
      }
    };

    domElement.addEventListener('dblclick', handleDoubleClick);
    return () => domElement.removeEventListener('dblclick', handleDoubleClick);
  }, [gl.domElement, selectedId, onClearSelection]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;
    if (!controls) return;

    const selectedBody = getBodyById(selectedId);

    // 1. Initial cinematic entry glide into the elevated 8-ring overview
    if (isEnteringRef.current) {
      entryProgressRef.current = Math.min(1, entryProgressRef.current + dt * 0.4);
      const t = 1 - Math.pow(1 - entryProgressRef.current, 3);
      camera.position.lerpVectors(ENTRY_START, HOME_POSITION, t);
      controls.target.lerp(ORIGIN, 1 - Math.exp(-5 * dt));
      if (entryProgressRef.current >= 1) {
        isEnteringRef.current = false;
      }
    } else if (selectedBody) {
      // 2. Track the focused planet (or Sun) smoothly in real time
      if (selectedBody.id === 'sun') {
        desiredTarget.copy(ORIGIN);
      } else {
        const livePos = positionsRef?.current?.[selectedBody.id];
        if (livePos) {
          desiredTarget.copy(livePos);
        } else {
          desiredTarget.copy(ORIGIN);
        }
      }

      // Carry the camera along with the moving planet when orbiting freely
      if (hasPrevPosRef.current && !isGlidingRef.current) {
        deltaMove.subVectors(desiredTarget, prevTrackedPos);
        camera.position.add(deltaMove);
        controls.target.add(deltaMove);
      } else {
        controls.target.lerp(desiredTarget, 1 - Math.exp(-5.5 * dt));
      }

      prevTrackedPos.copy(desiredTarget);
      hasPrevPosRef.current = true;

      if (isGlidingRef.current && !isInteractingRef.current) {
        const focusDist = selectedBody.focusDistance || 8;
        if (selectedBody.id === 'sun') {
          desiredCamPos.set(focusDist * 0.35, focusDist * 0.42, focusDist * 0.85);
        } else {
          // Dramatic 3/4 sunlit terminator vantage point
          toSun.copy(desiredTarget).negate().normalize();
          sideVec.crossVectors(upAxis, toSun).normalize();
          desiredCamPos
            .copy(desiredTarget)
            .addScaledVector(toSun, focusDist * 0.62)
            .addScaledVector(sideVec, focusDist * 0.72)
            .addScaledVector(upAxis, focusDist * 0.32);
        }

        const k = 1 - Math.exp(-4.2 * dt);
        camera.position.lerp(desiredCamPos, k);

        if (
          camera.position.distanceTo(desiredCamPos) < 0.12 &&
          controls.target.distanceTo(desiredTarget) < 0.08
        ) {
          isGlidingRef.current = false;
        }
      }
    } else if (isGlidingRef.current && !isInteractingRef.current) {
      // 3. Smooth glide back to elevated full-system overview
      const k = 1 - Math.exp(-3.6 * dt);
      camera.position.lerp(HOME_POSITION, k);
      controls.target.lerp(ORIGIN, k);

      if (
        camera.position.distanceTo(HOME_POSITION) < 0.18 &&
        controls.target.distanceTo(ORIGIN) < 0.08
      ) {
        camera.position.copy(HOME_POSITION);
        controls.target.copy(ORIGIN);
        isGlidingRef.current = false;
      }
    }

    // Subtle idle orbital drift when in full overview
    if (isInteractingRef.current) {
      idleTimerRef.current = 0;
      controls.autoRotate = false;
    } else if (!reducedMotion && !isEnteringRef.current && !selectedBody) {
      idleTimerRef.current += dt;
      controls.autoRotate = idleTimerRef.current > 4.0;
    } else {
      controls.autoRotate = false;
    }

    controls.update();
  });

  const selectedBody = getBodyById(selectedId);
  const minDistance = selectedBody?.minDistance ?? 12;
  const maxDistance = selectedBody?.maxDistance ?? 265;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.05}
      enablePan={!selectedId}
      panSpeed={0.62}
      screenSpacePanning
      enableRotate
      rotateSpeed={0.55}
      enableZoom
      zoomSpeed={0.78}
      minDistance={minDistance}
      maxDistance={maxDistance}
      autoRotate={!reducedMotion && !selectedId}
      autoRotateSpeed={0.14}
      onStart={() => {
        isEnteringRef.current = false;
        isGlidingRef.current = false;
        isInteractingRef.current = true;
      }}
      onEnd={() => {
        isInteractingRef.current = false;
        idleTimerRef.current = 0;
      }}
    />
  );
}
