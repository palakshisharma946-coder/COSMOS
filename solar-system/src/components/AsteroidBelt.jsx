import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Main Asteroid Belt nestled cleanly between Mars (31.5) and Jupiter (43.0).
 * Rendered in a single GPU InstancedMesh draw call with zero per-asteroid CPU
 * updates per frame for silky 60fps performance.
 */
function AsteroidBelt({
  count = 1100,
  innerRadius = 33.8,
  outerRadius = 36.8,
  effectiveSpeedRef,
  visible = true,
  reducedMotion = false,
}) {
  const meshRef = useRef(null);
  const groupRef = useRef(null);

  const geometry = useMemo(() => new THREE.DodecahedronGeometry(1, 0), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#a8a29a',
        roughness: 0.94,
        metalness: 0.08,
      }),
    []
  );

  // Precompute deterministic organic transforms & mineral rock colors once
  const instances = useMemo(() => {
    const rng = createRng(73319);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const rockPalette = ['#6e6a66', '#8a8278', '#5c5856', '#9b8d7e', '#78736d'];
    const matrices = [];
    const colors = [];

    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      // Gaussian-like radial clustering near belt center
      const u = (rng() + rng()) * 0.5;
      const radius = innerRadius + u * (outerRadius - innerRadius);
      const y = (rng() - 0.5) * 1.15 * (1 - Math.abs(u - 0.5));

      const baseScale = 0.042 + Math.pow(rng(), 2.8) * 0.145;
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      dummy.scale.set(
        baseScale * (0.65 + rng() * 0.7),
        baseScale * (0.55 + rng() * 0.65),
        baseScale * (0.65 + rng() * 0.7)
      );
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());

      color.set(rockPalette[Math.floor(rng() * rockPalette.length)]);
      color.offsetHSL(0, 0, (rng() - 0.5) * 0.08);
      colors.push(color.clone());
    }

    return { matrices, colors };
  }, [count, innerRadius, outerRadius]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < instances.matrices.length; i++) {
      mesh.setMatrixAt(i, instances.matrices[i]);
      mesh.setColorAt(i, instances.colors[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [instances]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const motion = reducedMotion ? 0.15 : 1.0;
    const speed = effectiveSpeedRef ? effectiveSpeedRef.current : 1.0;
    // Slow collective Keplerian drift between Mars and Jupiter
    groupRef.current.rotation.y += dt * 0.048 * motion * speed;
  });

  return (
    <group ref={groupRef} name="main-asteroid-belt" visible={visible}>
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, count]}
        frustumCulled={false}
      />
    </group>
  );
}

export default memo(AsteroidBelt);
