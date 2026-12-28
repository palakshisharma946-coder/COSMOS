import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const STREAK_COUNT = 5;

function resetStreak(streak, initialDelay = 0) {
  // Spawn on a far spherical shell so shooting stars feel genuinely distant
  const radius = 195 + Math.random() * 115;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);

  const start = new THREE.Vector3(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );

  // Tangent direction along the celestial sphere so streaks slice across the sky gracefully
  const up = Math.abs(start.y / radius) > 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const tangentA = new THREE.Vector3().crossVectors(start, up).normalize();
  const tangentB = new THREE.Vector3().crossVectors(start, tangentA).normalize();
  const dirAngle = Math.random() * Math.PI * 2;
  const dir = tangentA
    .multiplyScalar(Math.cos(dirAngle))
    .add(tangentB.multiplyScalar(Math.sin(dirAngle)))
    .normalize();

  streak.start.copy(start);
  streak.dir.copy(dir);
  streak.speed = 65 + Math.random() * 55;
  streak.length = 16 + Math.random() * 18;
  streak.duration = 0.85 + Math.random() * 0.7;
  streak.elapsed = -initialDelay;
  streak.active = false;
  streak.hue = Math.random() > 0.35 ? 0 : 1; // Cool ice-white or faint electric blue
}

/**
 * Occasional subtle, realistic shooting stars streaking across distant space.
 * Uses pre-allocated BufferGeometries — zero GC allocations inside useFrame.
 */
function ShootingStars({ reducedMotion = false }) {
  const lineRefs = useRef([]);

  const streaks = useMemo(() => {
    return Array.from({ length: STREAK_COUNT }, (_, idx) => {
      const s = {
        start: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        speed: 80,
        length: 22,
        duration: 1.1,
        elapsed: 0,
        active: false,
        hue: 0,
      };
      // Staggered rare arrivals so the sky stays calm and mysterious
      resetStreak(s, 1.8 + idx * 3.6 + Math.random() * 4.5);
      return s;
    });
  }, []);

  const lineObjects = useMemo(() => {
    return streaks.map((s) => {
      const positions = new Float32Array(6); // Tail (0) -> Head (1)
      const colors = new Float32Array(6);

      const headColor = s.hue === 0 ? new THREE.Color('#eef7ff') : new THREE.Color('#9be2ff');
      // Tail fades to pure black (transparent under AdditiveBlending)
      colors[0] = 0;
      colors[1] = 0;
      colors[2] = 0;
      colors[3] = headColor.r;
      colors[4] = headColor.g;
      colors[5] = headColor.b;

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;

      return { geo, mat, line };
    });
  }, [streaks]);

  useEffect(() => {
    return () => {
      lineObjects.forEach(({ geo, mat }) => {
        geo.dispose();
        mat.dispose();
      });
    };
  }, [lineObjects]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);

    for (let i = 0; i < STREAK_COUNT; i++) {
      const s = streaks[i];
      const obj = lineObjects[i];
      s.elapsed += dt;

      if (s.elapsed < 0) {
        obj.mat.opacity = 0;
        continue;
      }

      const progress = s.elapsed / s.duration;
      if (progress >= 1) {
        obj.mat.opacity = 0;
        resetStreak(s, 5.5 + Math.random() * 11.0);
        continue;
      }

      const dist = s.elapsed * s.speed;
      const headX = s.start.x + s.dir.x * dist;
      const headY = s.start.y + s.dir.y * dist;
      const headZ = s.start.z + s.dir.z * dist;

      const tailLength = s.length * Math.sin(progress * Math.PI);
      const tailX = headX - s.dir.x * tailLength;
      const tailY = headY - s.dir.y * tailLength;
      const tailZ = headZ - s.dir.z * tailLength;

      const posAttr = obj.geo.attributes.position;
      posAttr.setXYZ(0, tailX, tailY, tailZ);
      posAttr.setXYZ(1, headX, headY, headZ);
      posAttr.needsUpdate = true;

      // Graceful fade in and long delicate dissolve
      obj.mat.opacity = Math.sin(progress * Math.PI) * 0.82;
    }
  });

  return (
    <group name="shooting-stars">
      {lineObjects.map((obj, idx) => (
        <primitive
          key={idx}
          ref={(el) => {
            lineRefs.current[idx] = el;
          }}
          object={obj.line}
        />
      ))}
    </group>
  );
}

export default memo(ShootingStars);
