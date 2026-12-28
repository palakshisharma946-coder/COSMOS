import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;

  attribute float aSize;
  attribute float aBrightness;
  attribute float aPhase;
  attribute float aTwinkleSpeed;
  attribute float aTwinkleAmp;
  attribute float aSpike;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.0, -mvPosition.z);

    // Delicate organic twinkling computed entirely on the GPU
    float waveA = sin(uTime * aTwinkleSpeed + aPhase);
    float waveB = sin(uTime * (aTwinkleSpeed * 0.43) + aPhase * 1.9);
    float twinkle = 1.0 - aTwinkleAmp + aTwinkleAmp * (0.68 * waveA + 0.32 * waveB);
    twinkle = mix(twinkle, 1.0, uReducedMotion);

    vColor = aColor;
    vAlpha = clamp(aBrightness * twinkle, 0.06, 1.0);
    vSpike = aSpike;

    float pointSize = aSize * (310.0 / dist) * uPixelRatio;
    gl_PointSize = clamp(pointSize, 1.2 * uPixelRatio, 24.0 * uPixelRatio);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpike;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Bright pinpoint core + soft optical scatter halo
    float core = exp(-d * d * 44.0);
    float innerHalo = exp(-d * d * 13.0) * 0.52;
    float outerHalo = exp(-d * d * 4.8) * 0.2;

    // Ultra-delicate telescope diffraction flare on only the brightest hero stars
    float spikeX = exp(-abs(uv.y) * 58.0) * exp(-abs(uv.x) * 7.5);
    float spikeY = exp(-abs(uv.x) * 58.0) * exp(-abs(uv.y) * 7.5);
    float spikes = (spikeX + spikeY) * 0.38 * vSpike;

    float shape = core + innerHalo + outerHalo + spikes;
    float edgeFade = smoothstep(0.5, 0.3, d);
    float alpha = shape * edgeFade * vAlpha;

    // Hot white center lifting into the star's natural spectral tint
    vec3 color = mix(vColor, vec3(1.0), core * 0.62);
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Natural astronomical spectral palette: crisp whites, ice/electric blues, subtle violet-white & warm gold
const STAR_PALETTE = [
  new THREE.Color('#ffffff'), // Pure white
  new THREE.Color('#f4f8ff'), // Cool white
  new THREE.Color('#dbeafe'), // Ice white
  new THREE.Color('#b4d4ff'), // Celestial blue
  new THREE.Color('#7cc4ff'), // Luminous blue
  new THREE.Color('#4db8ff'), // Electric blue giant
  new THREE.Color('#d8ccff'), // Delicate pale violet-white
  new THREE.Color('#ffe9c8'), // Rare warm gold-white distant star
];

function buildStarLayerGeometry(count, seed, minR, maxR, mode) {
  const rng = createRng(seed);
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const brightness = new Float32Array(count);
  const phases = new Float32Array(count);
  const twinkleSpeeds = new Float32Array(count);
  const twinkleAmps = new Float32Array(count);
  const spikes = new Float32Array(count);
  const colors = new Float32Array(count * 3);

  const tilt = 0.45;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let x = 0;
    let y = 0;
    let z = 0;

    if (mode === 'band') {
      const theta = rng() * Math.PI * 2;
      const radius = minR + Math.pow(rng(), 0.7) * (maxR - minR);
      const v = (rng() - 0.5) * 2;
      const height = Math.sign(v) * Math.pow(Math.abs(v), 2.3) * (radius * 0.34);

      const gx = Math.cos(theta) * radius;
      const gz = Math.sin(theta) * radius;
      x = gx;
      y = height * cosT + gz * sinT;
      z = -height * sinT + gz * cosT;
    } else {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const radius = minR + Math.pow(rng(), mode === 'far' ? 0.65 : 0.9) * (maxR - minR);
      x = radius * Math.sin(phi) * Math.cos(theta);
      y = radius * Math.cos(phi);
      z = radius * Math.sin(phi) * Math.sin(theta);
    }

    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;

    const mag = rng();
    if (mag > 0.992) {
      sizes[i] = 5.4 + rng() * 3.8;
      brightness[i] = 0.9 + rng() * 0.1;
      twinkleAmps[i] = 0.24 + rng() * 0.16;
      spikes[i] = 1.0;
    } else if (mag > 0.935) {
      sizes[i] = 2.6 + rng() * 1.8;
      brightness[i] = 0.72 + rng() * 0.24;
      twinkleAmps[i] = 0.16 + rng() * 0.16;
      spikes[i] = rng() > 0.65 ? 0.45 : 0.0;
    } else if (mag > 0.62) {
      sizes[i] = 1.5 + rng() * 1.0;
      brightness[i] = 0.44 + rng() * 0.34;
      twinkleAmps[i] = 0.1 + rng() * 0.14;
      spikes[i] = 0.0;
    } else {
      sizes[i] = 0.8 + rng() * 0.8;
      brightness[i] = 0.2 + rng() * 0.32;
      twinkleAmps[i] = 0.05 + rng() * 0.09;
      spikes[i] = 0.0;
    }

    phases[i] = rng() * Math.PI * 2;
    twinkleSpeeds[i] = 0.5 + rng() * 1.9;

    const cPick = rng();
    let color;
    if (cPick < 0.3) color = STAR_PALETTE[0];
    else if (cPick < 0.48) color = STAR_PALETTE[1];
    else if (cPick < 0.62) color = STAR_PALETTE[2];
    else if (cPick < 0.74) color = STAR_PALETTE[3];
    else if (cPick < 0.84) color = STAR_PALETTE[4];
    else if (cPick < 0.91) color = STAR_PALETTE[5];
    else if (cPick < 0.96) color = STAR_PALETTE[6];
    else color = STAR_PALETTE[7];

    colors[i3] = color.r;
    colors[i3 + 1] = color.g;
    colors[i3 + 2] = color.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aTwinkleSpeed', new THREE.BufferAttribute(twinkleSpeeds, 1));
  geo.setAttribute('aTwinkleAmp', new THREE.BufferAttribute(twinkleAmps, 1));
  geo.setAttribute('aSpike', new THREE.BufferAttribute(spikes, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Multi-layer 11,800-star field creating authentic 3D parallax across far,
 * galactic-band, and mid-depth shells in just 3 ultra-light GPU draw calls.
 */
function Starfield({ reducedMotion = false }) {
  const farMatRef = useRef(null);
  const bandMatRef = useRef(null);
  const nearMatRef = useRef(null);

  const farRef = useRef(null);
  const bandRef = useRef(null);
  const nearRef = useRef(null);

  const { gl } = useThree();

  const layers = useMemo(
    () => ({
      far: buildStarLayerGeometry(6200, 42071, 210, 440, 'far'),
      band: buildStarLayerGeometry(4000, 51923, 120, 360, 'band'),
      near: buildStarLayerGeometry(1600, 68147, 52, 175, 'near'),
    }),
    []
  );

  const makeUniforms = useMemo(() => {
    const pixelRatio = Math.min(gl.getPixelRatio(), 2);
    const reduced = reducedMotion ? 1.0 : 0.0;
    return () => ({
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uReducedMotion: { value: reduced },
    });
  }, [gl, reducedMotion]);

  const farUniforms = useMemo(makeUniforms, [makeUniforms]);
  const bandUniforms = useMemo(makeUniforms, [makeUniforms]);
  const nearUniforms = useMemo(makeUniforms, [makeUniforms]);

  useEffect(() => {
    return () => {
      layers.far.dispose();
      layers.band.dispose();
      layers.near.dispose();
    };
  }, [layers]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const pr = Math.min(gl.getPixelRatio(), 2);
    const rm = reducedMotion ? 1.0 : 0.0;

    for (const matRef of [farMatRef, bandMatRef, nearMatRef]) {
      if (matRef.current) {
        matRef.current.uniforms.uTime.value += dt;
        matRef.current.uniforms.uPixelRatio.value = pr;
        matRef.current.uniforms.uReducedMotion.value = rm;
      }
    }

    // Subtle differential sidereal drift adds living 3D depth
    if (!reducedMotion) {
      if (farRef.current) farRef.current.rotation.y += dt * 0.0022;
      if (bandRef.current) bandRef.current.rotation.y += dt * 0.004;
      if (nearRef.current) nearRef.current.rotation.y += dt * 0.0072;
    }
  });

  return (
    <group name="starfield-layers">
      <points ref={farRef} geometry={layers.far} frustumCulled={false}>
        <shaderMaterial
          ref={farMatRef}
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={farUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points ref={bandRef} geometry={layers.band} frustumCulled={false}>
        <shaderMaterial
          ref={bandMatRef}
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={bandUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points ref={nearRef} geometry={layers.near} frustumCulled={false}>
        <shaderMaterial
          ref={nearMatRef}
          vertexShader={VERTEX_SHADER}
          fragmentShader={FRAGMENT_SHADER}
          uniforms={nearUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

export default memo(Starfield);
