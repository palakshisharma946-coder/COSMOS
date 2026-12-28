import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/* ============================================================================
   1. Animated Solar Photosphere (3D domain-warped fBM plasma — zero UV seams)
   ============================================================================ */

const PHOTOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec3 vObjectPos;

  void main() {
    vObjectPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalDir = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PHOTOSPHERE_FRAGMENT = /* glsl */ `
  uniform float uTime;

  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec3 vObjectPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec3(1.4, -1.2, 0.8);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float t = uTime * 0.14;
    vec3 p = vObjectPos * 3.1;

    // Two-pass domain warp creates natural boiling convection & swirling plasma
    vec3 warpA = vec3(
      fbm(p + vec3(t, -t * 0.35, 0.0)),
      fbm(p + vec3(-t * 0.4, t * 0.8, 2.7)),
      fbm(p + vec3(1.9, t * 0.5, -t * 0.7))
    );
    vec3 warpB = p + (warpA - 0.5) * 1.45;

    float granulation = fbm(warpB * 1.85 - vec3(0.0, t * 0.6, t * 0.45));
    float fineCells = fbm(warpB * 4.4 + vec3(t * 0.9, 0.0, -t * 0.5));
    float surface = clamp(granulation * 0.68 + fineCells * 0.32, 0.0, 1.0);

    // Subtle dark active sunspot pores & super-bright magnetic faculae filaments
    float sunspots = smoothstep(0.22, 0.42, fbm(p * 1.35 + warpA * 0.9 - vec3(t * 0.15)));
    float filaments = pow(smoothstep(0.55, 0.92, surface), 1.8);
    float heat = clamp(surface * (0.58 + 0.42 * sunspots) + filaments * 0.34, 0.0, 1.0);

    // Scientifically inspired solar temperature ramp (deep umber -> magma -> gold -> incandescent white)
    vec3 umber = vec3(0.32, 0.055, 0.008);
    vec3 deepOrange = vec3(0.86, 0.24, 0.025);
    vec3 solarAmber = vec3(1.0, 0.56, 0.09);
    vec3 solarGold = vec3(1.0, 0.84, 0.36);
    vec3 coreWhite = vec3(1.0, 0.97, 0.86);

    vec3 color = mix(umber, deepOrange, smoothstep(0.0, 0.32, heat));
    color = mix(color, solarAmber, smoothstep(0.26, 0.56, heat));
    color = mix(color, solarGold, smoothstep(0.52, 0.8, heat));
    color = mix(color, coreWhite, smoothstep(0.76, 1.0, heat));

    // Realistic solar limb darkening with a warm luminous chromosphere rim
    float ndotv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
    float limbDarkening = mix(0.46, 1.08, pow(ndotv, 0.48));
    float rimFlare = pow(1.0 - ndotv, 3.6);

    color *= limbDarkening;
    color += vec3(1.0, 0.42, 0.08) * rimFlare * (0.65 + 0.45 * filaments);

    gl_FragColor = vec4(color * 1.55, 1.0);
  }
`;

/* ============================================================================
   2. Luminous Inner Rim / Chromosphere Halo
   ============================================================================ */

const CHROMOSPHERE_VERTEX = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec3 vObjectPos;

  void main() {
    vObjectPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalDir = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CHROMOSPHERE_FRAGMENT = /* glsl */ `
  uniform float uTime;

  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec3 vObjectPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  void main() {
    float ndotv = clamp(dot(normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.8);

    float flareNoise =
      noise(vObjectPos * 5.2 + vec3(uTime * 0.22, -uTime * 0.14, 0.0)) * 0.65 +
      noise(vObjectPos * 11.0 - vec3(uTime * 0.32, uTime * 0.18, 1.3)) * 0.35;

    float pulse = 0.88 + 0.12 * sin(uTime * 0.9 + flareNoise * 4.0);
    float alpha = fresnel * (0.58 + flareNoise * 0.52) * pulse;

    vec3 color = mix(vec3(1.0, 0.38, 0.06), vec3(1.0, 0.82, 0.38), fresnel * 0.72);
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

/* ============================================================================
   3. Volumetric Outer Corona Shell (BackSide atmospheric falloff + streamers)
   ============================================================================ */

const CORONA_VERTEX = /* glsl */ `
  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec3 vObjectPos;

  void main() {
    vObjectPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalDir = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CORONA_FRAGMENT = /* glsl */ `
  uniform float uTime;

  varying vec3 vNormalDir;
  varying vec3 vViewDir;
  varying vec3 vObjectPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  void main() {
    // BackSide normal faces inward; negate so falloff peaks near the Sun's silhouette edge
    float edge = clamp(dot(-normalize(vNormalDir), normalize(vViewDir)), 0.0, 1.0);
    float falloff = pow(edge, 3.6);

    float streamer =
      noise(vObjectPos * 3.8 + vec3(uTime * 0.12, -uTime * 0.08, 0.5)) * 0.65 +
      noise(vObjectPos * 8.4 - vec3(uTime * 0.19, uTime * 0.1, 2.1)) * 0.35;

    float breathe = 0.86 + 0.14 * sin(uTime * 0.62 + streamer * 2.4);
    float alpha = falloff * (0.48 + streamer * 0.42) * breathe;

    vec3 innerGlow = vec3(1.0, 0.72, 0.28);
    vec3 outerGlow = vec3(0.88, 0.32, 0.06);
    vec3 color = mix(outerGlow, innerGlow, pow(edge, 1.8));

    gl_FragColor = vec4(color, clamp(alpha * 0.72, 0.0, 1.0));
  }
`;

// Soft procedural atmospheric radial glow texture (zero external image downloads)
function createAtmosphericGlowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 248, 222, 0.92)');
  grad.addColorStop(0.16, 'rgba(255, 208, 118, 0.52)');
  grad.addColorStop(0.36, 'rgba(255, 142, 46, 0.2)');
  grad.addColorStop(0.58, 'rgba(186, 74, 24, 0.07)');
  grad.addColorStop(0.78, 'rgba(84, 34, 62, 0.024)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function Sun({
  radius = 6.2,
  visible = true,
  onSelect,
  onHover,
  reducedMotion = false,
}) {
  const sunGroupRef = useRef(null);
  const photosphereMatRef = useRef(null);
  const chromosphereMatRef = useRef(null);
  const coronaMatRef = useRef(null);
  const glowSpriteRef = useRef(null);
  const glowTimeRef = useRef(0);

  const geometries = useMemo(
    () => ({
      photosphere: new THREE.SphereGeometry(radius, 72, 72),
      chromosphere: new THREE.SphereGeometry(radius * 1.045, 56, 56),
      corona: new THREE.SphereGeometry(radius * 1.56, 56, 56),
    }),
    [radius]
  );

  const glowTexture = useMemo(() => createAtmosphericGlowTexture(), []);

  const photosphereUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const chromosphereUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const coronaUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  useEffect(() => {
    return () => {
      geometries.photosphere.dispose();
      geometries.chromosphere.dispose();
      geometries.corona.dispose();
      glowTexture.dispose();
    };
  }, [geometries, glowTexture]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const motionScale = reducedMotion ? 0.15 : 1.0;
    glowTimeRef.current += dt * motionScale;

    if (photosphereMatRef.current) {
      photosphereMatRef.current.uniforms.uTime.value += dt * motionScale;
    }
    if (chromosphereMatRef.current) {
      chromosphereMatRef.current.uniforms.uTime.value += dt * motionScale;
    }
    if (coronaMatRef.current) {
      coronaMatRef.current.uniforms.uTime.value += dt * motionScale;
    }

    // Slow continuous axial rotation of the Sun itself
    if (sunGroupRef.current && !reducedMotion) {
      sunGroupRef.current.rotation.y += dt * 0.045;
    }

    // Gentle living pulse on the wide atmospheric glow sprite (clamped delta-time)
    if (glowSpriteRef.current && !reducedMotion) {
      const t = glowTimeRef.current;
      const s = radius * (5.15 + Math.sin(t * 0.55) * 0.14);
      glowSpriteRef.current.scale.set(s, s, 1);
      glowSpriteRef.current.material.opacity = 0.62 + Math.sin(t * 0.42 + 0.8) * 0.06;
    }
  });

  const baseGlowScale = radius * 5.15;

  return (
    <group name="sun-assembly" position={[0, 0, 0]}>
      {/* Central illumination source ready for future planets */}
      <pointLight
        color="#ffedd2"
        intensity={3.0}
        distance={0}
        decay={0}
      />

      {/* Slowly rotating solar body + tight chromosphere rim (light stays active!) */}
      <group ref={sunGroupRef} visible={visible}>
        <mesh
          geometry={geometries.photosphere}
          name="sun-photosphere"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.('sun');
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover?.('sun');
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            onHover?.((current) => (current === 'sun' ? null : current));
          }}
        >
          <shaderMaterial
            ref={photosphereMatRef}
            vertexShader={PHOTOSPHERE_VERTEX}
            fragmentShader={PHOTOSPHERE_FRAGMENT}
            uniforms={photosphereUniforms}
            toneMapped={true}
          />
        </mesh>

        <mesh geometry={geometries.chromosphere} name="sun-chromosphere" renderOrder={1}>
          <shaderMaterial
            ref={chromosphereMatRef}
            vertexShader={CHROMOSPHERE_VERTEX}
            fragmentShader={CHROMOSPHERE_FRAGMENT}
            uniforms={chromosphereUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Outer volumetric corona extending smoothly into deep space */}
      <mesh geometry={geometries.corona} name="sun-corona" renderOrder={2} visible={visible}>
        <shaderMaterial
          ref={coronaMatRef}
          vertexShader={CORONA_VERTEX}
          fragmentShader={CORONA_FRAGMENT}
          uniforms={coronaUniforms}
          side={THREE.BackSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Wide atmospheric halo billboard (zero expensive post-processing) */}
      <sprite
        ref={glowSpriteRef}
        name="sun-atmospheric-glow"
        scale={[baseGlowScale, baseGlowScale, 1]}
        renderOrder={0}
        visible={visible}
      >
        <spriteMaterial
          map={glowTexture}
          transparent
          opacity={0.62}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
}

export default memo(Sun);
