import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/**
 * Full-sphere procedural deep-space nebula backdrop.
 * Deep obsidian blacks, midnight blue galactic band, muted indigo/violet clouds,
 * and whisper-soft pink dust filaments — rich in every camera direction with
 * zero cartoon neon and zero external texture fetches.
 */
const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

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
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amp * noise(p);
      p = p * 2.06 + vec3(1.3, -1.7, 0.9);
      amp *= 0.49;
    }
    return value;
  }

  void main() {
    vec3 d = normalize(vWorldDir);

    // Tilted galactic equator (~26 degrees)
    float tilt = 0.45;
    float ct = cos(tilt);
    float st = sin(tilt);
    vec3 g = vec3(d.x, d.y * ct - d.z * st, d.y * st + d.z * ct);

    float band = exp(-abs(g.y) * 3.8);
    float wideVeil = exp(-abs(g.y) * 1.65);

    // Ultra-slow living cosmic drift
    float drift = uTime * 0.0032;
    vec3 warp = vec3(
      fbm(d * 1.8 + vec3(drift, 0.0, -drift * 0.5)),
      fbm(d * 1.8 + vec3(2.4, -drift * 0.4, 1.1)),
      fbm(d * 1.8 + vec3(-1.3, drift * 0.3, 3.2))
    );

    float nBroad = fbm(g * 2.5 + warp * 0.65);
    float nDetail = fbm(g * 5.6 - warp * 0.45 + vec3(drift * 0.5));
    float dustRift = smoothstep(0.32, 0.72, fbm(g * 4.2 + vec3(1.7, 0.3, -2.1)));

    // Nebula cloud density masks in distinct directions so every view is compelling
    float blueCloud = smoothstep(0.36, 0.84, nBroad * 0.72 + nDetail * 0.28);
    float violetCloud = smoothstep(0.42, 0.86, fbm(d * 2.6 + vec3(-2.1, 1.4, 0.8) + warp * 0.5));
    float pinkFilament = pow(smoothstep(0.56, 0.92, fbm(d * 3.4 + vec3(1.2, -1.9, -2.4) + warp * 0.55)), 1.9);

    // Restrained, photographic Hubble/JWST deep-space palette
    vec3 abyss = vec3(0.0, 0.0, 0.003);
    vec3 midnight = vec3(0.008, 0.022, 0.062);
    vec3 deepIndigo = vec3(0.024, 0.018, 0.078);
    vec3 cosmicViolet = vec3(0.055, 0.024, 0.115);
    vec3 electricMist = vec3(0.024, 0.102, 0.22);
    vec3 dustyPink = vec3(0.145, 0.042, 0.105);

    vec3 color = abyss;
    color += midnight * wideVeil * 0.52;
    color += deepIndigo * (0.16 + 0.52 * violetCloud) * (0.35 + 0.65 * wideVeil);
    color += electricMist * band * blueCloud * 0.68;
    color += cosmicViolet * violetCloud * (0.28 + 0.72 * band) * 0.58;
    color += dustyPink * pinkFilament * (0.24 + 0.76 * band) * 0.48;

    // Off-axis distant nebula pockets so looking up, down, or behind reveals depth
    float pocketA = pow(max(0.0, dot(d, normalize(vec3(-0.62, 0.34, -0.71)))), 4.0);
    float pocketB = pow(max(0.0, dot(d, normalize(vec3(0.68, -0.28, -0.68)))), 4.2);
    float pocketC = pow(max(0.0, dot(d, normalize(vec3(0.18, 0.46, 0.87)))), 4.5);

    color += mix(deepIndigo, electricMist, blueCloud) * pocketA * (0.45 + 0.55 * nDetail);
    color += mix(cosmicViolet, dustyPink, pinkFilament) * pocketB * (0.35 + 0.5 * violetCloud);
    color += mix(midnight, cosmicViolet, violetCloud * 0.7) * pocketC * 0.62;

    // Subtle dark molecular dust lane carved gently through the bright band
    float laneMask = band * (1.0 - dustRift) * 0.42;
    color *= (1.0 - laneMask);

    gl_FragColor = vec4(color, 1.0);
  }
`;

function MidnightAtmosphere() {
  const materialRef = useRef(null);

  const geometry = useMemo(() => new THREE.SphereGeometry(480, 56, 36), []);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh geometry={geometry} frustumCulled={false} renderOrder={-10}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        toneMapped={true}
      />
    </mesh>
  );
}

export default memo(MidnightAtmosphere);
