import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  attribute float aDriftSpeed;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;

    // Gentle suspended cosmic drift on the GPU
    float t = uTime * aDriftSpeed * (1.0 - uReducedMotion);
    pos.x += sin(t + aPhase) * 1.8;
    pos.y += cos(t * 0.72 + aPhase * 1.4) * 1.4;
    pos.z += sin(t * 0.56 + aPhase * 2.1) * 1.8;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(1.0, -mvPosition.z);

    // Subtle luminous breathing
    float pulse = mix(0.62 + 0.38 * sin(uTime * 0.55 + aPhase), 1.0, uReducedMotion);
    vColor = aColor;
    vAlpha = aAlpha * pulse;

    float pointSize = aSize * (340.0 / dist) * uPixelRatio;
    gl_PointSize = clamp(pointSize, 2.0 * uPixelRatio, 36.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Ultra-soft volumetric bokeh glow for distant blue cosmic motes
    float softGlow = pow(max(0.0, 1.0 - d * 2.0), 2.8);
    float core = exp(-d * d * 24.0) * 0.55;
    float alpha = (softGlow * 0.55 + core) * vAlpha;

    // AdditiveBlending multiplies by srcAlpha, keeping glow silky and un-crushed
    gl_FragColor = vec4(vColor, alpha);
  }
`;

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BLUE_DUST_PALETTE = [
  new THREE.Color('#38bdf8'), // Electric blue
  new THREE.Color('#60a5fa'), // Celestial blue
  new THREE.Color('#818cf8'), // Soft indigo-violet
  new THREE.Color('#a78bfa'), // Muted cosmic violet
  new THREE.Color('#7dd3fc'), // Ice blue highlight
  new THREE.Color('#e879b9'), // Rare delicate rose dust mote
];

function CosmicParticles({ count = 340, reducedMotion = false }) {
  const materialRef = useRef(null);
  const { gl } = useThree();

  const geometry = useMemo(() => {
    const rng = createRng(91823);

    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const phases = new Float32Array(count);
    const driftSpeeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      // Scattered across distant mid-to-far space so they feel ethereal, never intrusive
      const radius = 32 + Math.pow(rng(), 0.72) * 145;

      positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = radius * Math.cos(phi);
      positions[i3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      sizes[i] = 4.5 + rng() * 10.5;
      alphas[i] = 0.08 + rng() * 0.22;
      phases[i] = rng() * Math.PI * 2;
      driftSpeeds[i] = 0.14 + rng() * 0.28;

      const color = BLUE_DUST_PALETTE[Math.floor(rng() * BLUE_DUST_PALETTE.length)];
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aDriftSpeed', new THREE.BufferAttribute(driftSpeeds, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [count]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uReducedMotion: { value: reducedMotion ? 1.0 : 0.0 },
    }),
    [gl, reducedMotion]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
      materialRef.current.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 2);
      materialRef.current.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
    }
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

export default memo(CosmicParticles);
