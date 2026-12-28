import * as THREE from 'three';

/**
 * High-resolution deterministic procedural CanvasTexture generator for all 8
 * planets, independent cloud decks (Earth, Venus, Jupiter), Earth's night-side
 * city lights, Moon, and multi-division ring systems (Saturn, Uranus).
 *
 * All noise is horizontally periodic so textures wrap seamlessly around spheres
 * with zero UV seam and zero external CORS/network dependency.
 */

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function mixRgb(a, b, t) {
  const k = clamp(t);
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

function createPeriodicNoise(seed) {
  const rng = createRng(seed);
  const perm = new Uint8Array(512);
  const vals = new Float32Array(256);

  for (let i = 0; i < 256; i++) {
    vals[i] = rng();
    perm[i] = i;
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) {
    perm[i + 256] = perm[i];
  }

  function hash2(ix, iy) {
    return vals[perm[(perm[ix & 255] + (iy & 255)) & 255]];
  }

  function noise(x, y, periodX) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);

    const x0 = ((xi % periodX) + periodX) % periodX;
    const x1 = (x0 + 1) % periodX;

    const a = hash2(x0, yi);
    const b = hash2(x1, yi);
    const c = hash2(x0, yi + 1);
    const d = hash2(x1, yi + 1);

    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }

  function fbm(u, v, baseFreqX = 6, baseFreqY = 3, octaves = 5) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let fx = baseFreqX;
    let fy = baseFreqY;

    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(u * fx, v * fy, fx);
      norm += amp;
      amp *= 0.5;
      fx *= 2;
      fy *= 2;
    }

    return sum / norm;
  }

  return { fbm, rng };
}

function buildCanvas(width, height, pixelFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const idx = (y * width + x) * 4;
      const [r, g, b, a = 255] = pixelFn(u, v, x, y);
      data[idx] = clamp(r, 0, 255);
      data[idx + 1] = clamp(g, 0, 255);
      data[idx + 2] = clamp(b, 0, 255);
      data[idx + 3] = clamp(a, 0, 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

function toTexture(canvas, isSRGB = true, anisotropy = 8) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function stampCraters(canvas, bumpCanvas, rng, count, minR, maxR, options = {}) {
  const {
    darkAlpha = 0.44,
    rimAlpha = 0.34,
    rimColor = '212, 208, 200',
    floorColor = '38, 35, 34',
    ejectaRays = false,
  } = options;

  const ctx = canvas.getContext('2d');
  const bCtx = bumpCanvas ? bumpCanvas.getContext('2d') : null;
  const w = canvas.width;
  const h = canvas.height;

  for (let i = 0; i < count; i++) {
    const cx = rng() * w;
    const cy = 28 + rng() * (h - 56);
    const r = minR + Math.pow(rng(), 1.7) * (maxR - minR);

    for (const ox of [0, cx < r * 2.5 ? w : cx > w - r * 2.5 ? -w : null]) {
      if (ox === null) continue;
      const px = cx + ox;

      // Occasional subtle bright ejecta rays on larger fresh impacts
      if (ejectaRays && r > maxR * 0.58) {
        const rayCount = 6 + Math.floor(rng() * 5);
        ctx.save();
        ctx.translate(px, cy);
        for (let k = 0; k < rayCount; k++) {
          const ang = (k / rayCount) * Math.PI * 2 + (rng() - 0.5) * 0.4;
          const len = r * (2.0 + rng() * 1.6);
          const rg = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
          rg.addColorStop(0, `rgba(${rimColor}, 0.22)`);
          rg.addColorStop(1, `rgba(${rimColor}, 0)`);
          ctx.strokeStyle = rg;
          ctx.lineWidth = Math.max(1, r * 0.14);
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r * 0.9, Math.sin(ang) * r * 0.9);
          ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
          ctx.stroke();
        }
        ctx.restore();
      }

      const grad = ctx.createRadialGradient(px, cy, r * 0.08, px, cy, r);
      grad.addColorStop(0.0, `rgba(${floorColor}, ${darkAlpha})`);
      grad.addColorStop(0.68, `rgba(${floorColor}, ${darkAlpha * 0.55})`);
      grad.addColorStop(0.88, `rgba(${rimColor}, ${rimAlpha})`);
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, cy, r, 0, Math.PI * 2);
      ctx.fill();

      if (bCtx) {
        const bGrad = bCtx.createRadialGradient(px, cy, r * 0.05, px, cy, r);
        bGrad.addColorStop(0.0, 'rgba(18, 18, 18, 0.78)');
        bGrad.addColorStop(0.68, 'rgba(58, 58, 58, 0.42)');
        bGrad.addColorStop(0.88, 'rgba(248, 248, 248, 0.62)');
        bGrad.addColorStop(1.0, 'rgba(128, 128, 128, 0)');
        bCtx.fillStyle = bGrad;
        bCtx.beginPath();
        bCtx.arc(px, cy, r, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }
}

export function createPlanetMaps(id) {
  switch (id) {
    case 'mercury': {
      const { fbm, rng } = createPeriodicNoise(1103);
      const { fbm: micro } = createPeriodicNoise(1117);
      const colorCanvas = buildCanvas(1024, 512, (u, v) => {
        const macro = fbm(u, v, 8, 4, 6);
        const ridges = fbm(u + 0.14, v, 18, 9, 4);
        const grit = micro(u, v, 36, 18, 3);
        const tone = smoothstep(0.18, 0.86, macro * 0.58 + ridges * 0.28 + grit * 0.14);
        return mixRgb([64, 63, 68], [190, 186, 178], tone);
      });
      const bumpCanvas = buildCanvas(1024, 512, (u, v) => {
        const val = clamp(fbm(u, v, 10, 5, 5) * 0.6 + micro(u, v, 32, 16, 4) * 0.4) * 205 + 24;
        return [val, val, val];
      });
      // Large old basins + dense sharp small impacts with bright ejecta rays
      stampCraters(colorCanvas, bumpCanvas, rng, 28, 14, 34, {
        darkAlpha: 0.42,
        rimAlpha: 0.36,
        ejectaRays: true,
      });
      stampCraters(colorCanvas, bumpCanvas, rng, 170, 2, 12, {
        darkAlpha: 0.45,
        rimAlpha: 0.32,
      });
      return {
        map: toTexture(colorCanvas, true),
        bumpMap: toTexture(bumpCanvas, false),
      };
    }

    case 'venus': {
      const { fbm } = createPeriodicNoise(2207);
      const { fbm: detail } = createPeriodicNoise(2221);
      const { fbm: upper } = createPeriodicNoise(2251);

      const colorCanvas = buildCanvas(1024, 512, (u, v) => {
        // Subtle equatorial V-shaped chevron super-rotation clouds
        const lat = v - 0.5;
        const chevron = Math.abs(lat) * 0.32;
        const warp = (fbm(u + chevron, v, 4, 2, 4) - 0.5) * 0.15;
        const bands = Math.sin((v + warp) * Math.PI * 10) * 0.5 + 0.5;
        const clouds = detail(u + chevron + warp * 0.85, v, 10, 5, 5);
        const t = clamp(bands * 0.44 + clouds * 0.56);
        let rgb = mixRgb([142, 96, 44], [234, 198, 128], t);
        rgb = mixRgb(rgb, [248, 228, 178], smoothstep(0.58, 0.94, clouds) * 0.48);
        return rgb;
      });
      const bumpCanvas = buildCanvas(1024, 512, (u, v) => {
        const b = detail(u, v, 8, 4, 4) * 210 + 22;
        return [b, b, b];
      });
      // Translucent upper sulfuric cloud deck rotating independently
      const cloudCanvas = buildCanvas(1024, 512, (u, v) => {
        const lat = Math.abs(v - 0.5);
        const warp = (upper(u + lat * 0.4, v, 6, 3, 4) - 0.5) * 0.12;
        const density = upper(u + lat * 0.5 + warp, v, 12, 6, 4);
        const alpha = smoothstep(0.42, 0.82, density) * 145;
        return [250, 232, 182, alpha];
      });

      return {
        map: toTexture(colorCanvas, true),
        bumpMap: toTexture(bumpCanvas, false),
        cloudMap: toTexture(cloudCanvas, true),
      };
    }

    case 'earth': {
      const { fbm } = createPeriodicNoise(3307);
      const { fbm: micro } = createPeriodicNoise(3329);
      const { fbm: cityNoise } = createPeriodicNoise(3373);
      const { rng: cityRng } = createPeriodicNoise(3377);

      const width = 2048;
      const height = 1024;

      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = width;
      colorCanvas.height = height;
      const cCtx = colorCanvas.getContext('2d');
      const cImg = cCtx.createImageData(width, height);

      const bumpCanvas = document.createElement('canvas');
      bumpCanvas.width = width;
      bumpCanvas.height = height;
      const bCtx = bumpCanvas.getContext('2d');
      const bImg = bCtx.createImageData(width, height);

      const roughCanvas = document.createElement('canvas');
      roughCanvas.width = width;
      roughCanvas.height = height;
      const rCtx = roughCanvas.getContext('2d');
      const rImg = rCtx.createImageData(width, height);

      const nightCanvas = document.createElement('canvas');
      nightCanvas.width = 1024;
      nightCanvas.height = 512;
      const nCtx = nightCanvas.getContext('2d');
      const nImg = nCtx.createImageData(1024, 512);

      for (let y = 0; y < height; y++) {
        const v = y / (height - 1);
        const lat = Math.abs(v - 0.5) * 2;
        for (let x = 0; x < width; x++) {
          const u = x / width;
          const idx = (y * width + x) * 4;

          const elev = fbm(u, v, 6, 3, 6);
          const det = micro(u, v, 24, 12, 4);
          const landVal = elev * 0.84 + det * 0.16;

          const iceMask = smoothstep(0.76, 0.9, lat + (det - 0.5) * 0.12);

          let rgb;
          let bumpVal;
          let roughVal;

          if (landVal < 0.51) {
            // Deep sapphire oceans transitioning into crisp turquoise coastal shelf
            const shelf = smoothstep(0.3, 0.51, landVal);
            const deep = mixRgb([6, 22, 64], [14, 66, 138], shelf);
            rgb = mixRgb(deep, [36, 134, 192], smoothstep(0.47, 0.51, landVal));
            bumpVal = 36;
            roughVal = 76; // Glossy ocean sunlight glint
          } else {
            // Detailed continents: forests, savannas, deserts, alpine ridges & snow
            const h = smoothstep(0.51, 0.85, landVal);
            const aridBelt = smoothstep(0.08, 0.42, lat) * (1 - smoothstep(0.42, 0.68, lat));
            const green = mixRgb([28, 72, 38], [68, 108, 52], det);
            const desert = mixRgb([148, 124, 80], [188, 158, 108], det);
            let land = mixRgb(green, desert, aridBelt * smoothstep(0.32, 0.72, det));
            land = mixRgb(land, [118, 108, 96], smoothstep(0.52, 0.82, h));
            rgb = mixRgb(land, [228, 234, 244], smoothstep(0.8, 0.96, h));
            bumpVal = lerp(108, 248, h);
            roughVal = 220; // Matte land
          }

          rgb = mixRgb(rgb, [232, 238, 246], iceMask);
          if (iceMask > 0.3) {
            roughVal = lerp(roughVal, 192, iceMask);
            bumpVal = lerp(bumpVal, 155, iceMask);
          }

          cImg.data[idx] = clamp(rgb[0], 0, 255);
          cImg.data[idx + 1] = clamp(rgb[1], 0, 255);
          cImg.data[idx + 2] = clamp(rgb[2], 0, 255);
          cImg.data[idx + 3] = 255;

          bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = clamp(bumpVal, 0, 255);
          bImg.data[idx + 3] = 255;

          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = clamp(roughVal, 0, 255);
          rImg.data[idx + 3] = 255;

          // Populate 1024x512 night-side city light grid on even pixels
          if ((x & 1) === 0 && (y & 1) === 0) {
            const nx = x >> 1;
            const ny = y >> 1;
            const nIdx = (ny * 1024 + nx) * 4;
            let glow = 0;
            if (landVal >= 0.515 && landVal < 0.67 && lat < 0.72 && iceMask < 0.25) {
              const coastal = smoothstep(0.67, 0.518, landVal);
              const habitable = 1 - smoothstep(0.46, 0.72, lat);
              const cluster = smoothstep(0.56, 0.82, cityNoise(u, v, 18, 9, 4));
              if (cluster > 0.04 && cityRng() > 0.54) {
                glow = cluster * (0.45 + 0.55 * coastal) * habitable * (0.45 + cityRng() * 0.55);
              }
            }
            nImg.data[nIdx] = clamp(glow * 255, 0, 255);
            nImg.data[nIdx + 1] = clamp(glow * 198, 0, 255);
            nImg.data[nIdx + 2] = clamp(glow * 116, 0, 255);
            nImg.data[nIdx + 3] = 255;
          }
        }
      }

      cCtx.putImageData(cImg, 0, 0);
      bCtx.putImageData(bImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);
      nCtx.putImageData(nImg, 0, 0);

      // Independent drifting cloud layer with synoptic swirls
      const { fbm: cloudNoise } = createPeriodicNoise(3391);
      const cloudCanvas = buildCanvas(1024, 512, (u, v) => {
        const warp = (cloudNoise(u, v, 4, 2, 3) - 0.5) * 0.095;
        const density = cloudNoise(u + warp, v, 10, 5, 5);
        const wisps = cloudNoise(u - warp * 0.6, v + 0.12, 22, 11, 3);
        const alpha = smoothstep(0.45, 0.78, density * 0.76 + wisps * 0.24) * 204;
        return [244, 249, 255, alpha];
      });

      return {
        map: toTexture(colorCanvas, true),
        bumpMap: toTexture(bumpCanvas, false),
        roughnessMap: toTexture(roughCanvas, false),
        cloudMap: toTexture(cloudCanvas, true),
        nightMap: toTexture(nightCanvas, true),
      };
    }

    case 'mars': {
      const { fbm, rng } = createPeriodicNoise(4409);
      const { fbm: detail } = createPeriodicNoise(4423);
      const colorCanvas = buildCanvas(1024, 512, (u, v) => {
        const lat = Math.abs(v - 0.5) * 2;
        const base = fbm(u, v, 6, 3, 6);
        const fine = detail(u, v, 24, 12, 4);
        const dust = fbm(u + 0.31, v + 0.18, 12, 6, 3);
        const t = smoothstep(0.2, 0.82, base * 0.66 + fine * 0.22 + dust * 0.12);
        let rgb = mixRgb([96, 40, 24], [206, 102, 58], t);

        // Dark basalt volcanic highlands (Syrtis-like maria)
        const basalt = smoothstep(0.58, 0.86, fbm(u + 0.41, v + 0.12, 4, 2, 4));
        rgb = mixRgb(rgb, [68, 30, 22], basalt * 0.48);

        // Subtle bright ochre dust plains
        rgb = mixRgb(rgb, [226, 156, 108], smoothstep(0.68, 0.95, fine) * 0.3);

        // Valles Marineris equatorial canyon scar
        const cdx = (u - 0.44) / 0.11;
        const cdy = (v - 0.54 + Math.sin(u * 38) * 0.008) / 0.018;
        const canyon = Math.exp(-(cdx * cdx * 0.9 + cdy * cdy * 1.4));
        rgb = mixRgb(rgb, [56, 22, 16], canyon * 0.68);

        // Polar ice caps
        const cap = smoothstep(0.84, 0.94, lat + (fine - 0.5) * 0.09);
        return mixRgb(rgb, [234, 226, 220], cap);
      });

      const bumpCanvas = buildCanvas(1024, 512, (u, v) => {
        let h = clamp(fbm(u, v, 10, 5, 5) * 0.62 + detail(u, v, 28, 14, 4) * 0.38);
        // Deepen Valles Marineris in relief
        const cdx = (u - 0.44) / 0.11;
        const cdy = (v - 0.54 + Math.sin(u * 38) * 0.008) / 0.018;
        h -= Math.exp(-(cdx * cdx * 0.9 + cdy * cdy * 1.4)) * 0.38;
        // Raise Olympus Mons volcanic shield
        const odx = (u - 0.24) / 0.04;
        const ody = (v - 0.42) / 0.055;
        h += Math.exp(-(odx * odx + ody * ody) * 1.6) * 0.42;
        const val = clamp(h) * 240;
        return [val, val, val];
      });

      stampCraters(colorCanvas, bumpCanvas, rng, 95, 2.5, 16, {
        darkAlpha: 0.32,
        rimAlpha: 0.24,
        floorColor: '62, 26, 18',
        rimColor: '220, 148, 104',
      });

      return {
        map: toTexture(colorCanvas, true),
        bumpMap: toTexture(bumpCanvas, false),
      };
    }

    case 'jupiter': {
      const { fbm } = createPeriodicNoise(5507);
      const { fbm: eddy } = createPeriodicNoise(5521);
      const { fbm: veil } = createPeriodicNoise(5563);

      const bandsPalette = [
        [108, 86, 70],
        [214, 188, 152],
        [168, 106, 68],
        [232, 218, 194],
        [136, 84, 56],
        [204, 156, 114],
        [182, 118, 76],
        [124, 102, 86],
      ];

      const colorCanvas = buildCanvas(1024, 512, (u, v) => {
        const turb = (fbm(u, v, 10, 7, 5) - 0.5) * 0.046;
        const fine = (eddy(u + turb * 2.4, v, 22, 12, 4) - 0.5) * 0.024;
        const bv = clamp(v + turb + fine);

        const pos = bv * bandsPalette.length * 1.85;
        const idx = Math.floor(pos) % bandsPalette.length;
        const nextIdx = (idx + 1) % bandsPalette.length;
        const frac = pos - Math.floor(pos);
        let rgb = mixRgb(bandsPalette[idx], bandsPalette[nextIdx], smoothstep(0.05, 0.95, frac));

        // Subtle polar stormy slate darkening
        const pole = smoothstep(0.68, 1.0, Math.abs(v - 0.5) * 2);
        rgb = mixRgb(rgb, [92, 86, 84], pole * 0.52);

        // Multi-ringed Great Red Spot vortex
        const dx = (u - 0.62) / 0.058;
        const dy = (v - 0.63) / 0.036;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 1.25) {
          const mask = smoothstep(1.25, 0.2, d);
          const swirl = Math.sin(d * 10.5 + fine * 16.0) * 0.5 + 0.5;
          const spot = mixRgb([156, 62, 42], [220, 128, 86], swirl * 0.62);
          rgb = mixRgb(rgb, spot, mask * 0.9);
        }

        // Small white storm ovals in southern belt
        for (const [ox, oy] of [
          [0.22, 0.71],
          [0.39, 0.71],
          [0.81, 0.69],
        ]) {
          const od = Math.hypot((u - ox) / 0.018, (v - oy) / 0.012);
          if (od < 1.0) {
            rgb = mixRgb(rgb, [238, 228, 212], smoothstep(1.0, 0.15, od) * 0.68);
          }
        }

        return rgb;
      });

      // Soft translucent upper jet-stream cloud layer creates visible atmospheric flow
      const cloudCanvas = buildCanvas(1024, 512, (u, v) => {
        const wisp = veil(u, v, 14, 10, 4);
        const latMask = Math.sin(v * Math.PI * 12) * 0.5 + 0.5;
        const alpha = smoothstep(0.56, 0.88, wisp) * latMask * 72;
        return [244, 228, 206, alpha];
      });

      return {
        map: toTexture(colorCanvas, true),
        cloudMap: toTexture(cloudCanvas, true),
      };
    }

    case 'saturn': {
      const { fbm } = createPeriodicNoise(6607);
      const colorCanvas = buildCanvas(1024, 512, (u, v) => {
        const turb = (fbm(u, v, 8, 5, 4) - 0.5) * 0.014;
        const bv = clamp(v + turb);
        const wave =
          Math.sin(bv * Math.PI * 18) * 0.24 +
          Math.sin(bv * Math.PI * 40 + 0.6) * 0.12 +
          Math.sin(bv * Math.PI * 74 + 1.4) * 0.05 +
          0.5;
        let rgb = mixRgb([158, 134, 98], [238, 222, 184], clamp(wave));
        const pole = smoothstep(0.68, 1.0, Math.abs(v - 0.5) * 2);
        rgb = mixRgb(rgb, [118, 112, 102], pole * 0.56);
        return rgb;
      });
      return { map: toTexture(colorCanvas, true) };
    }

    case 'uranus': {
      const { fbm } = createPeriodicNoise(7703);
      const colorCanvas = buildCanvas(1024, 512, (u, v) => {
        const n = fbm(u, v, 8, 4, 4);
        const bands = Math.sin(v * Math.PI * 9) * 0.35 + Math.sin(v * Math.PI * 20) * 0.12 + 0.5;
        const t = clamp(bands * 0.58 + n * 0.42);
        let rgb = mixRgb([108, 194, 212], [202, 240, 246], t);
        // Soft polar brightening haze
        const pole = smoothstep(0.55, 1.0, Math.abs(v - 0.5) * 2);
        rgb = mixRgb(rgb, [212, 244, 248], pole * 0.24);
        return rgb;
      });
      return { map: toTexture(colorCanvas, true) };
    }

    case 'neptune': {
      const { fbm } = createPeriodicNoise(8807);
      const { fbm: wisps } = createPeriodicNoise(8831);
      const colorCanvas = buildCanvas(1024, 512, (u, v) => {
        const warp = (fbm(u, v, 8, 4, 4) - 0.5) * 0.055;
        const bands = Math.sin((v + warp) * Math.PI * 12) * 0.5 + 0.5;
        const detail = wisps(u + warp * 1.4, v, 18, 8, 4);
        let rgb = mixRgb([16, 42, 138], [52, 114, 228], bands * 0.56 + detail * 0.44);

        // Subtle Great Dark Spot storm
        const dx = (u - 0.42) / 0.048;
        const dy = (v - 0.58) / 0.032;
        const d = Math.hypot(dx, dy);
        if (d < 1.1) {
          rgb = mixRgb(rgb, [10, 24, 88], smoothstep(1.1, 0.2, d) * 0.72);
        }

        // Crisp high-altitude white methane cirrus streaks
        const cirrus = smoothstep(0.7, 0.93, wisps(u * 1.3 + warp, v, 24, 8, 3));
        rgb = mixRgb(rgb, [188, 222, 255], cirrus * 0.46);
        return rgb;
      });
      return { map: toTexture(colorCanvas, true) };
    }

    default:
      return {};
  }
}

export function createMoonMaps() {
  const { fbm, rng } = createPeriodicNoise(9907);
  const colorCanvas = buildCanvas(512, 256, (u, v) => {
    const tone = smoothstep(0.18, 0.86, fbm(u, v, 8, 4, 5));
    return mixRgb([84, 86, 92], [198, 200, 206], tone);
  });
  const bumpCanvas = buildCanvas(512, 256, (u, v) => {
    const val = fbm(u, v, 10, 5, 4) * 200 + 28;
    return [val, val, val];
  });
  stampCraters(colorCanvas, bumpCanvas, rng, 58, 2, 10, {
    darkAlpha: 0.36,
    rimAlpha: 0.26,
  });
  return {
    map: toTexture(colorCanvas, true),
    bumpMap: toTexture(bumpCanvas, false),
  };
}

export function createRingTexture(style = 'saturn') {
  const width = 1024;
  const height = 8;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let x = 0; x < width; x++) {
    const t = x / (width - 1);
    let r = 220;
    let g = 200;
    let b = 168;
    let a = 0;

    if (style === 'saturn') {
      // D-ring (innermost whisper)
      const dRing = smoothstep(0.0, 0.03, t) * (1 - smoothstep(0.06, 0.08, t)) * 0.08;
      // C-ring (translucent dusky inner band)
      const cRing = smoothstep(0.08, 0.13, t) * (1 - smoothstep(0.22, 0.25, t)) * 0.26;
      // B-ring (dense luminous champagne/ivory band)
      const bRing = smoothstep(0.24, 0.28, t) * (1 - smoothstep(0.56, 0.59, t)) * 0.92;
      // Cassini Division gap (0.59..0.66)
      // A-ring with sharp Encke Gap (~0.84..0.855)
      const encke = 1 - Math.exp(-Math.pow((t - 0.848) / 0.008, 2)) * 0.85;
      const aRing = smoothstep(0.66, 0.7, t) * (1 - smoothstep(0.9, 0.925, t)) * 0.62 * encke;
      // Delicate outer F-ring filament
      const fRing = Math.exp(-Math.pow((t - 0.962) / 0.006, 2)) * 0.34;

      const ringlets =
        0.74 +
        0.14 * Math.sin(t * 210) +
        0.08 * Math.sin(t * 460 + 1.3) +
        0.04 * Math.cos(t * 780);

      a = (dRing + cRing + bRing + aRing + fRing) * clamp(ringlets, 0.35, 1.0);

      const tone = clamp(
        0.28 + 0.38 * Math.sin(t * 44) + 0.22 * Math.cos(t * 136) + 0.12 * Math.sin(t * 260)
      );
      const color = mixRgb([152, 128, 102], [242, 228, 202], tone);
      r = color[0];
      g = color[1];
      b = color[2];
    } else {
      // Uranus delicate multi-filament icy-cyan rings
      const inner = Math.exp(-Math.pow((t - 0.26) / 0.05, 2)) * 0.18;
      const mid = Math.exp(-Math.pow((t - 0.54) / 0.035, 2)) * 0.14;
      const outer = Math.exp(-Math.pow((t - 0.78) / 0.045, 2)) * 0.32;
      a = inner + mid + outer;
      r = 166;
      g = 224;
      b = 240;
    }

    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = clamp(a * 255, 0, 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
