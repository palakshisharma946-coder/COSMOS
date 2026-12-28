import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createMoonMaps, createPlanetMaps, createRingTexture } from '../utils/planetTextures.js';

// Night-side city lights shader for Earth (fades in strictly inside planetary shadow)
const NIGHT_LIGHTS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const NIGHT_LIGHTS_FRAGMENT = /* glsl */ `
  uniform sampler2D uNightMap;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(-vWorldPos); // Sun direction from planet
    float nightMask = smoothstep(0.14, -0.32, dot(N, L));
    vec3 lights = texture2D(uNightMap, vUv).rgb * nightMask * 1.15;
    float alpha = max(lights.r, max(lights.g, lights.b));
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(lights, clamp(alpha, 0.0, 1.0));
  }
`;

// Ring shader casting Saturn's soft realistic sphere shadow onto the back of its rings
const RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uPlanetCenter;
  uniform float uPlanetRadius;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.01) discard;

    // Cast soft shadow from the Sun at [0, 0, 0] across the planet's far rings
    vec3 sunToRing = normalize(vWorldPos);
    // Check if the planet sits between the ring fragment and the Sun
    float distAlong = dot(uPlanetCenter, sunToRing);
    float ringDist = length(vWorldPos);
    float shadow = 1.0;
    if (ringDist > distAlong) {
      vec3 closest = sunToRing * distAlong;
      float perp = length(closest - uPlanetCenter);
      shadow = smoothstep(uPlanetRadius * 0.92, uPlanetRadius * 1.12, perp);
      shadow = mix(0.14, 1.0, shadow);
    }

    gl_FragColor = vec4(tex.rgb * shadow, tex.a * uOpacity);
  }
`;

// Subtle physical Fresnel atmosphere glow tinted naturally by the Sun direction
const ATMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ATMOSPHERE_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    // Sun sits at world origin [0, 0, 0]
    vec3 L = normalize(-vWorldPos);

    float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.4);
    float daySide = smoothstep(-0.35, 0.55, dot(N, L));
    float alpha = rim * uStrength * (0.2 + 0.8 * daySide);

    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 1.0));
  }
`;

/**
 * Create RingGeometry with radial UVs so concentric ring bands & Cassini
 * Division wrap seamlessly around 360 degrees.
 */
function createRadialRingGeometry(innerRadius, outerRadius, segments = 128) {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = outerRadius - innerRadius;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.sqrt(x * x + y * y);
    uv.setXY(i, (r - innerRadius) / span, 0.5);
  }
  uv.needsUpdate = true;
  return geo;
}

function Planet({
  planet,
  positionsRef,
  anglesRef,
  effectiveSpeedRef,
  isFocused = false,
  isHovered = false,
  visible = true,
  onSelect,
  onHover,
  reducedMotion = false,
}) {
  const orbitRef = useRef(null);
  const scaleRef = useRef(null);
  const spinRef = useRef(null);
  const nightRef = useRef(null);
  const cloudsRef = useRef(null);
  const moonPivotRef = useRef(null);
  const extraMoonRefs = useRef([]);
  const angleRef = useRef(planet.initialAngle);

  // Build procedural surface, bump, cloud, moon, and ring maps once
  const maps = useMemo(() => createPlanetMaps(planet.id), [planet.id]);
  const moonMaps = useMemo(() => (planet.moon ? createMoonMaps() : null), [planet.moon]);
  const ringTexture = useMemo(
    () => (planet.rings ? createRingTexture(planet.rings.style) : null),
    [planet.rings]
  );

  // Shared geometries for this planet with proper disposal
  const geometries = useMemo(() => {
    const segs = planet.radius >= 1.5 ? 80 : 64;
    return {
      sphere: new THREE.SphereGeometry(planet.radius, segs, segs),
      nightLights: maps.nightMap ? new THREE.SphereGeometry(planet.radius * 1.004, segs, segs) : null,
      hit: new THREE.SphereGeometry(planet.hitRadius || planet.radius * 1.4, 16, 16),
      clouds: planet.hasClouds ? new THREE.SphereGeometry(planet.radius * 1.018, segs, segs) : null,
      atmosphere: planet.atmosphereColor
        ? new THREE.SphereGeometry(planet.radius * 1.065, 48, 48)
        : null,
      moon: planet.moon ? new THREE.SphereGeometry(planet.moon.radius, 32, 32) : null,
      extraMoons: planet.moons
        ? planet.moons.map((m) => new THREE.SphereGeometry(m.radius, 20, 20))
        : null,
      ring: planet.rings
        ? createRadialRingGeometry(planet.rings.innerRadius, planet.rings.outerRadius, 144)
        : null,
    };
  }, [planet, maps.nightMap]);

  const nightUniforms = useMemo(
    () => (maps.nightMap ? { uNightMap: { value: maps.nightMap } } : null),
    [maps.nightMap]
  );

  const atmosphereUniforms = useMemo(
    () =>
      planet.atmosphereColor
        ? {
            uColor: { value: new THREE.Color(planet.atmosphereColor) },
            uStrength: { value: planet.atmosphereStrength },
          }
        : null,
    [planet.atmosphereColor, planet.atmosphereStrength]
  );

  const ringMatRef = useRef(null);
  const ringUniforms = useMemo(
    () =>
      ringTexture && planet.rings
        ? {
            uMap: { value: ringTexture },
            uPlanetCenter: { value: new THREE.Vector3() },
            uPlanetRadius: { value: planet.radius },
            uOpacity: { value: planet.rings.style === 'saturn' ? 0.96 : 0.7 },
          }
        : null,
    [ringTexture, planet.rings, planet.radius]
  );

  // Dispose GPU assets cleanly on unmount
  useEffect(() => {
    return () => {
      Object.values(maps).forEach((tex) => tex && tex.dispose());
      if (moonMaps) Object.values(moonMaps).forEach((tex) => tex && tex.dispose());
      if (ringTexture) ringTexture.dispose();
      Object.entries(geometries).forEach(([key, geo]) => {
        if (key === 'extraMoons' && Array.isArray(geo)) {
          geo.forEach((g) => g.dispose());
        } else if (geo && typeof geo.dispose === 'function') {
          geo.dispose();
        }
      });
    };
  }, [maps, moonMaps, ringTexture, geometries]);

  // Set initial orbital coordinates before first frame
  useEffect(() => {
    const x = Math.cos(angleRef.current) * planet.orbitRadius;
    const z = Math.sin(angleRef.current) * planet.orbitRadius;
    if (orbitRef.current) {
      orbitRef.current.position.set(x, 0, z);
    }
    if (positionsRef?.current) {
      positionsRef.current[planet.id] = new THREE.Vector3(x, 0, z);
    }
  }, [planet.id, planet.orbitRadius, positionsRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const motion = reducedMotion ? 0.15 : 1.0;
    const speed = effectiveSpeedRef ? effectiveSpeedRef.current : 1.0;
    const spinSpeed = Math.min(speed, 2.5);

    // Read exact synchronized angle from the centralized Time Machine clock
    if (orbitRef.current) {
      const syncedAngle =
        anglesRef?.current && typeof anglesRef.current[planet.id] === 'number'
          ? anglesRef.current[planet.id]
          : angleRef.current;
      angleRef.current = syncedAngle;
      const x = Math.cos(syncedAngle) * planet.orbitRadius;
      const z = Math.sin(syncedAngle) * planet.orbitRadius;
      orbitRef.current.position.set(x, 0, z);
      if (positionsRef?.current?.[planet.id]) {
        positionsRef.current[planet.id].set(x, 0, z);
      }
      if (ringMatRef.current) {
        ringMatRef.current.uniforms.uPlanetCenter.value.set(x, 0, z);
      }
    }

    // Subtle tactile hover scale pulse in overview (clean 1.0 when exploring)
    if (scaleRef.current) {
      const targetScale = isHovered && !isFocused && !reducedMotion ? 1.08 : 1.0;
      const next = scaleRef.current.scale.x + (targetScale - scaleRef.current.scale.x) * Math.min(1, dt * 9);
      scaleRef.current.scale.setScalar(next);
    }

    // Individual planet axial rotation (Saturn's rings remain rigidly attached via tilt group)
    if (spinRef.current) {
      spinRef.current.rotation.y += planet.rotationSpeed * dt * motion * spinSpeed;
      if (nightRef.current) {
        nightRef.current.rotation.y = spinRef.current.rotation.y;
      }
    }

    // Independent drifting cloud layer (Earth clouds, Venus chevrons, Jupiter jet streams)
    if (cloudsRef.current) {
      const mult = planet.cloudSpeedMultiplier || 1.18;
      cloudsRef.current.rotation.y += planet.rotationSpeed * mult * dt * motion * spinSpeed;
    }

    // Moon orbit around Earth
    if (moonPivotRef.current && planet.moon) {
      moonPivotRef.current.rotation.y += planet.moon.orbitSpeed * dt * motion * speed;
    }

    // Major moons (Jupiter's Galilean moons & Saturn's Titan)
    if (planet.moons && extraMoonRefs.current.length) {
      planet.moons.forEach((m, idx) => {
        const pivot = extraMoonRefs.current[idx];
        if (pivot) {
          pivot.rotation.y += m.orbitSpeed * dt * motion * speed;
        }
      });
    }
  });

  const handlePointerOver = (event) => {
    event.stopPropagation();
    onHover?.(planet.id);
  };

  const handlePointerOut = (event) => {
    event.stopPropagation();
    onHover?.((current) => (current === planet.id ? null : current));
  };

  const handleClick = (event) => {
    event.stopPropagation();
    onSelect?.(planet.id);
  };

  return (
    <group rotation={[planet.orbitInclination, 0, 0]} name={`${planet.id}-orbit-plane`}>
      <group ref={orbitRef} name={`planet-${planet.id}`} visible={visible}>
        {/* Generous invisible hit sphere makes small planets easy to click from overview */}
        <mesh
          geometry={geometries.hit}
          onPointerOver={handlePointerOver}
          onPointerOut={handlePointerOut}
          onClick={handleClick}
        >
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>

        {/* Axial tilt & subtle hover scale container */}
        <group ref={scaleRef} rotation={[0, 0, planet.axialTilt]}>
          {/* Rotating planetary body */}
          <mesh
            ref={spinRef}
            geometry={geometries.sphere}
            name={`${planet.id}-surface`}
            onPointerOver={handlePointerOver}
            onPointerOut={handlePointerOut}
            onClick={handleClick}
          >
            <meshStandardMaterial
              map={maps.map}
              bumpMap={maps.bumpMap || null}
              bumpScale={planet.bumpScale || 0}
              roughnessMap={maps.roughnessMap || null}
              roughness={maps.roughnessMap ? 1.0 : planet.roughness}
              metalness={0.0}
            />
          </mesh>

          {/* Earth golden city lights visible strictly on the night hemisphere */}
          {geometries.nightLights && nightUniforms && (
            <mesh ref={nightRef} geometry={geometries.nightLights} name={`${planet.id}-night-lights`}>
              <shaderMaterial
                vertexShader={NIGHT_LIGHTS_VERTEX}
                fragmentShader={NIGHT_LIGHTS_FRAGMENT}
                uniforms={nightUniforms}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          )}

          {/* Earth drifting cloud deck */}
          {geometries.clouds && maps.cloudMap && (
            <mesh ref={cloudsRef} geometry={geometries.clouds} name={`${planet.id}-clouds`}>
              <meshStandardMaterial
                map={maps.cloudMap}
                transparent
                opacity={0.86}
                depthWrite={false}
                roughness={0.9}
                metalness={0.0}
              />
            </mesh>
          )}

          {/* Subtle day-side atmospheric limb scattering */}
          {geometries.atmosphere && atmosphereUniforms && (
            <mesh geometry={geometries.atmosphere} name={`${planet.id}-atmosphere`}>
              <shaderMaterial
                vertexShader={ATMOSPHERE_VERTEX}
                fragmentShader={ATMOSPHERE_FRAGMENT}
                uniforms={atmosphereUniforms}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          )}

          {/* Separate 3D ring geometry for Saturn and Uranus with realistic planet shadow */}
          {geometries.ring && ringUniforms && (
            <mesh
              geometry={geometries.ring}
              rotation={[-Math.PI / 2, 0, 0]}
              name={`${planet.id}-rings`}
            >
              <shaderMaterial
                ref={ringMatRef}
                vertexShader={RING_VERTEX}
                fragmentShader={RING_FRAGMENT}
                uniforms={ringUniforms}
                transparent
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          )}
        </group>

        {/* Earth's cratered Moon */}
        {planet.moon && geometries.moon && moonMaps && (
          <group ref={moonPivotRef} name={`${planet.id}-moon-orbit`}>
            <mesh
              geometry={geometries.moon}
              position={[planet.moon.orbitRadius, 0.22, 0]}
              name={`${planet.id}-moon`}
            >
              <meshStandardMaterial
                map={moonMaps.map}
                bumpMap={moonMaps.bumpMap}
                bumpScale={0.03}
                roughness={0.96}
                metalness={0.0}
              />
            </mesh>
          </group>
        )}

        {/* Major moons (Galilean moons around Jupiter, Titan around Saturn) */}
        {planet.moons && geometries.extraMoons &&
          planet.moons.map((m, idx) => (
            <group
              key={m.id}
              rotation={[m.inclination || 0, idx * 1.65, 0]}
              name={`${planet.id}-moon-${m.id}-plane`}
            >
              <group
                ref={(el) => {
                  extraMoonRefs.current[idx] = el;
                }}
              >
                <mesh
                  geometry={geometries.extraMoons[idx]}
                  position={[m.orbitRadius, 0, 0]}
                  name={`${planet.id}-moon-${m.id}`}
                >
                  <meshStandardMaterial
                    color={m.color}
                    roughness={0.88}
                    metalness={0.04}
                  />
                </mesh>
              </group>
            </group>
          ))}
      </group>
    </group>
  );
}

export default memo(Planet);

