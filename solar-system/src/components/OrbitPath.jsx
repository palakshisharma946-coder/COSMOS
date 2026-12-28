import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const ORBIT_VERTEX = /* glsl */ `
  varying vec2 vLocalXY;

  void main() {
    vLocalXY = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Renders a razor-thin luminous blue-white orbital ring with a soft atmospheric
 * glow halo and a delicate trailing sheen immediately behind the planet's
 * live orbital angle.
 */
const ORBIT_FRAGMENT = /* glsl */ `
  uniform float uRadius;
  uniform float uHalfWidth;
  uniform float uPlanetAngle;
  uniform float uBaseOpacity;

  varying vec2 vLocalXY;

  void main() {
    float r = length(vLocalXY);
    float dist = abs(r - uRadius);
    float normDist = dist / uHalfWidth;

    if (normDist > 1.0) discard;

    // Crisp inner blue-white filament + soft atmospheric blue halo
    float core = exp(-normDist * normDist * 28.0);
    float halo = exp(-normDist * normDist * 3.8) * 0.48;

    // Match the mesh's rotation.x = -PI/2 mapping so local XY maps to world XZ
    // worldX = localX, worldZ = -localY
    float theta = atan(-vLocalXY.y, vLocalXY.x);

    // Distance behind the planet along the orbital travel direction
    float behind = mod(uPlanetAngle - theta + 6.2831853, 6.2831853);
    float wake = exp(-behind * 1.65) * smoothstep(0.0, 0.04, behind);

    // Subtle opposite-side harmonic starlight accent for futuristic elegance
    float opposite = mod(uPlanetAngle + 3.1415926 - theta + 6.2831853, 6.2831853);
    float accent = exp(-pow(min(opposite, 6.2831853 - opposite) * 3.8, 2.0)) * 0.22;

    // Elegant luminous blue-white palette with faint violet-ice fringe
    vec3 haloColor = vec3(0.26, 0.54, 0.98);
    vec3 coreColor = vec3(0.78, 0.92, 1.0);
    vec3 wakeColor = vec3(0.94, 0.98, 1.0);

    vec3 color = mix(haloColor, coreColor, clamp(core * 1.25, 0.0, 1.0));
    color = mix(color, wakeColor, clamp(wake * 0.45 + accent, 0.0, 1.0));

    float intensity = (core * 0.95 + halo) * (uBaseOpacity + wake * 0.36 + accent);
    float edgeFade = smoothstep(1.0, 0.62, normDist);

    gl_FragColor = vec4(color, clamp(intensity * edgeFade, 0.0, 1.0));
  }
`;

/**
 * Elegant concentric glowing orbital ring centered strictly on the Sun.
 * Reads live orbital angle directly from SolarSystem's shared `anglesRef`
 * so the trailing highlight remains locked to its planet permanently.
 */
function OrbitPath({
  planetId,
  radius,
  initialAngle = 0,
  anglesRef,
  isActive = false,
  visible = true,
  segments = 256,
}) {
  const matRef = useRef(null);

  // Scale halo width subtly with orbit radius so both inner and outer rings stay fine & legible
  const halfWidth = useMemo(() => Math.min(0.68, Math.max(0.32, radius * 0.0085)), [radius]);
  const baseOpacity = useMemo(() => 0.38 + Math.min(0.14, radius * 0.0016), [radius]);

  const geometry = useMemo(
    () => new THREE.RingGeometry(radius - halfWidth, radius + halfWidth, segments, 1),
    [radius, halfWidth, segments]
  );

  const uniforms = useMemo(
    () => ({
      uRadius: { value: radius },
      uHalfWidth: { value: halfWidth },
      uPlanetAngle: { value: initialAngle },
      // Keep outer rings gracefully visible as they recede into deep space
      uBaseOpacity: { value: baseOpacity },
    }),
    [radius, halfWidth, initialAngle, baseOpacity]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    if (!matRef.current) return;
    const dt = Math.min(delta, 0.05);
    const liveAngle = anglesRef?.current?.[planetId];
    if (typeof liveAngle === 'number') {
      matRef.current.uniforms.uPlanetAngle.value = liveAngle;
    }
    const targetOpacity = isActive ? Math.min(0.95, baseOpacity + 0.42) : baseOpacity;
    const current = matRef.current.uniforms.uBaseOpacity.value;
    matRef.current.uniforms.uBaseOpacity.value += (targetOpacity - current) * Math.min(1, dt * 8);
  });

  return (
    <mesh
      geometry={geometry}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      visible={visible}
      frustumCulled={false}
      renderOrder={1}
    >
      <shaderMaterial
        ref={matRef}
        vertexShader={ORBIT_VERTEX}
        fragmentShader={ORBIT_FRAGMENT}
        uniforms={uniforms}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

export default memo(OrbitPath);
