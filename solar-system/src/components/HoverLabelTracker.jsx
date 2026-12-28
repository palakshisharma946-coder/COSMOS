import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getBodyById } from '../data/solarSystemData.js';

const worldPos = new THREE.Vector3();
const topEdgePos = new THREE.Vector3();
const projCenter = new THREE.Vector3();
const projTop = new THREE.Vector3();
const camUp = new THREE.Vector3();

/**
 * Projects the hovered planet's (or Sun's) live 3D world position onto 2D
 * screen coordinates every frame and updates the DOM label element directly
 * via transform3d — zero React re-renders, silky 60fps orbital tracking,
 * never covering the planet itself.
 */
export default function HoverLabelTracker({
  hoveredId = null,
  selectedId = null,
  positionsRef,
  labelRef,
}) {
  const { camera, size } = useThree();
  const visibleRef = useRef(false);

  useFrame(() => {
    const el = labelRef?.current;
    if (!el) return;

    const shouldShow = Boolean(hoveredId && hoveredId !== selectedId);
    const body = shouldShow ? getBodyById(hoveredId) : null;

    if (!body) {
      if (visibleRef.current) {
        visibleRef.current = false;
        el.classList.remove('is-visible');
      }
      return;
    }

    // Grab exact live world position
    if (body.id === 'sun') {
      worldPos.set(0, 0, 0);
    } else {
      const live = positionsRef?.current?.[body.id];
      if (!live) {
        el.classList.remove('is-visible');
        visibleRef.current = false;
        return;
      }
      worldPos.copy(live);
    }

    // Project center and apparent upper edge so the label hovers neatly above the planet
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const visualRadius = body.rings ? body.rings.outerRadius * 0.72 : body.radius;
    topEdgePos.copy(worldPos).addScaledVector(camUp, visualRadius);

    projCenter.copy(worldPos).project(camera);
    projTop.copy(topEdgePos).project(camera);

    // Hide cleanly if behind the camera
    if (projCenter.z > 1 || projTop.z > 1) {
      el.classList.remove('is-visible');
      visibleRef.current = false;
      return;
    }

    const screenX = (projTop.x * 0.5 + 0.5) * size.width;
    const rawTopY = (-projTop.y * 0.5 + 0.5) * size.height;
    const centerY = (-projCenter.y * 0.5 + 0.5) * size.height;
    // Maintain a clean visual clearance above the planet silhouette
    const clearance = Math.max(16, Math.min(28, Math.abs(centerY - rawTopY) * 0.25 + 14));
    const screenY = Math.max(58, Math.min(size.height - 108, rawTopY - clearance));
    const clampedX = Math.max(92, Math.min(size.width - 92, screenX));

    el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0) translate(-50%, -100%)`;
    if (!visibleRef.current) {
      visibleRef.current = true;
      el.classList.add('is-visible');
    }
  });

  return null;
}

