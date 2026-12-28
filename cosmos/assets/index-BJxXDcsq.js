import{r as d,u as ee,j as i,a as Me,O as ct,C as lt,c as ut}from"./r3f-JSjlYEpH.js";import{o as J,p as Xe,h as W,q as Q,r as Ne,s as Y,V as z,t as dt,u as mt,v as ke,f as Ee,w as He,D as Ke,x as Ze,y as Je,z as ht,E as ft,F as pt,G as gt,H as vt,A as xt}from"./three-DJU0LtRV.js";(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))n(o);new MutationObserver(o=>{for(const s of o)if(s.type==="childList")for(const l of s.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&n(l)}).observe(document,{childList:!0,subtree:!0});function a(o){const s={};return o.integrity&&(s.integrity=o.integrity),o.referrerPolicy&&(s.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?s.credentials="include":o.crossOrigin==="anonymous"?s.credentials="omit":s.credentials="same-origin",s}function n(o){if(o.ep)return;o.ep=!0;const s=a(o);fetch(o.href,s)}})();const bt=`
  varying vec3 vWorldDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`,yt=`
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
`;function Mt(){const t=d.useRef(null),e=d.useMemo(()=>new J(480,56,36),[]),a=d.useMemo(()=>({uTime:{value:0}}),[]);return d.useEffect(()=>()=>{e.dispose()},[e]),ee((n,o)=>{t.current&&(t.current.uniforms.uTime.value+=Math.min(o,.05))}),i.jsx("mesh",{geometry:e,frustumCulled:!1,renderOrder:-10,children:i.jsx("shaderMaterial",{ref:t,vertexShader:bt,fragmentShader:yt,uniforms:a,side:Xe,depthWrite:!1,toneMapped:!0})})}const wt=d.memo(Mt),Se=`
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
`,Pe=`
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
`;function St(t){let e=t>>>0;return()=>(e=e*1664525+1013904223>>>0,e/4294967296)}const ie=[new W("#ffffff"),new W("#f4f8ff"),new W("#dbeafe"),new W("#b4d4ff"),new W("#7cc4ff"),new W("#4db8ff"),new W("#d8ccff"),new W("#ffe9c8")];function Te(t,e,a,n,o){const s=St(e),l=new Float32Array(t*3),r=new Float32Array(t),c=new Float32Array(t),u=new Float32Array(t),f=new Float32Array(t),m=new Float32Array(t),h=new Float32Array(t),g=new Float32Array(t*3),v=.45,x=Math.cos(v),w=Math.sin(v);for(let p=0;p<t;p++){const b=p*3;let P=0,M=0,C=0;if(o==="band"){const k=s()*Math.PI*2,L=a+Math.pow(s(),.7)*(n-a),_=(s()-.5)*2,S=Math.sign(_)*Math.pow(Math.abs(_),2.3)*(L*.34),N=Math.cos(k)*L,E=Math.sin(k)*L;P=N,M=S*x+E*w,C=-S*w+E*x}else{const k=s(),L=s(),_=k*Math.PI*2,S=Math.acos(2*L-1),N=a+Math.pow(s(),o==="far"?.65:.9)*(n-a);P=N*Math.sin(S)*Math.cos(_),M=N*Math.cos(S),C=N*Math.sin(S)*Math.sin(_)}l[b]=P,l[b+1]=M,l[b+2]=C;const T=s();T>.992?(r[p]=5.4+s()*3.8,c[p]=.9+s()*.1,m[p]=.24+s()*.16,h[p]=1):T>.935?(r[p]=2.6+s()*1.8,c[p]=.72+s()*.24,m[p]=.16+s()*.16,h[p]=s()>.65?.45:0):T>.62?(r[p]=1.5+s()*1,c[p]=.44+s()*.34,m[p]=.1+s()*.14,h[p]=0):(r[p]=.8+s()*.8,c[p]=.2+s()*.32,m[p]=.05+s()*.09,h[p]=0),u[p]=s()*Math.PI*2,f[p]=.5+s()*1.9;const R=s();let A;R<.3?A=ie[0]:R<.48?A=ie[1]:R<.62?A=ie[2]:R<.74?A=ie[3]:R<.84?A=ie[4]:R<.91?A=ie[5]:R<.96?A=ie[6]:A=ie[7],g[b]=A.r,g[b+1]=A.g,g[b+2]=A.b}const y=new Ne;return y.setAttribute("position",new Y(l,3)),y.setAttribute("aSize",new Y(r,1)),y.setAttribute("aBrightness",new Y(c,1)),y.setAttribute("aPhase",new Y(u,1)),y.setAttribute("aTwinkleSpeed",new Y(f,1)),y.setAttribute("aTwinkleAmp",new Y(m,1)),y.setAttribute("aSpike",new Y(h,1)),y.setAttribute("aColor",new Y(g,3)),y}function Pt({reducedMotion:t=!1}){const e=d.useRef(null),a=d.useRef(null),n=d.useRef(null),o=d.useRef(null),s=d.useRef(null),l=d.useRef(null),{gl:r}=Me(),c=d.useMemo(()=>({far:Te(6200,42071,210,440,"far"),band:Te(4e3,51923,120,360,"band"),near:Te(1600,68147,52,175,"near")}),[]),u=d.useMemo(()=>{const g=Math.min(r.getPixelRatio(),2),v=t?1:0;return()=>({uTime:{value:0},uPixelRatio:{value:g},uReducedMotion:{value:v}})},[r,t]),f=d.useMemo(u,[u]),m=d.useMemo(u,[u]),h=d.useMemo(u,[u]);return d.useEffect(()=>()=>{c.far.dispose(),c.band.dispose(),c.near.dispose()},[c]),ee((g,v)=>{const x=Math.min(v,.05),w=Math.min(r.getPixelRatio(),2),y=t?1:0;for(const p of[e,a,n])p.current&&(p.current.uniforms.uTime.value+=x,p.current.uniforms.uPixelRatio.value=w,p.current.uniforms.uReducedMotion.value=y);t||(o.current&&(o.current.rotation.y+=x*.0022),s.current&&(s.current.rotation.y+=x*.004),l.current&&(l.current.rotation.y+=x*.0072))}),i.jsxs("group",{name:"starfield-layers",children:[i.jsx("points",{ref:o,geometry:c.far,frustumCulled:!1,children:i.jsx("shaderMaterial",{ref:e,vertexShader:Se,fragmentShader:Pe,uniforms:f,transparent:!0,depthWrite:!1,blending:Q})}),i.jsx("points",{ref:s,geometry:c.band,frustumCulled:!1,children:i.jsx("shaderMaterial",{ref:a,vertexShader:Se,fragmentShader:Pe,uniforms:m,transparent:!0,depthWrite:!1,blending:Q})}),i.jsx("points",{ref:l,geometry:c.near,frustumCulled:!1,children:i.jsx("shaderMaterial",{ref:n,vertexShader:Se,fragmentShader:Pe,uniforms:h,transparent:!0,depthWrite:!1,blending:Q})})]})}const Tt=d.memo(Pt),Ct=`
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
`,At=`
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
`;function Rt(t){let e=t>>>0;return()=>(e=e*1664525+1013904223>>>0,e/4294967296)}const ze=[new W("#38bdf8"),new W("#60a5fa"),new W("#818cf8"),new W("#a78bfa"),new W("#7dd3fc"),new W("#e879b9")];function jt({count:t=340,reducedMotion:e=!1}){const a=d.useRef(null),{gl:n}=Me(),o=d.useMemo(()=>{const l=Rt(91823),r=new Float32Array(t*3),c=new Float32Array(t),u=new Float32Array(t),f=new Float32Array(t),m=new Float32Array(t),h=new Float32Array(t*3);for(let v=0;v<t;v++){const x=v*3,w=l(),y=l(),p=w*Math.PI*2,b=Math.acos(2*y-1),P=32+Math.pow(l(),.72)*145;r[x]=P*Math.sin(b)*Math.cos(p),r[x+1]=P*Math.cos(b),r[x+2]=P*Math.sin(b)*Math.sin(p),c[v]=4.5+l()*10.5,u[v]=.08+l()*.22,f[v]=l()*Math.PI*2,m[v]=.14+l()*.28;const M=ze[Math.floor(l()*ze.length)];h[x]=M.r,h[x+1]=M.g,h[x+2]=M.b}const g=new Ne;return g.setAttribute("position",new Y(r,3)),g.setAttribute("aSize",new Y(c,1)),g.setAttribute("aAlpha",new Y(u,1)),g.setAttribute("aPhase",new Y(f,1)),g.setAttribute("aDriftSpeed",new Y(m,1)),g.setAttribute("aColor",new Y(h,3)),g},[t]),s=d.useMemo(()=>({uTime:{value:0},uPixelRatio:{value:Math.min(n.getPixelRatio(),2)},uReducedMotion:{value:e?1:0}}),[n,e]);return d.useEffect(()=>()=>{o.dispose()},[o]),ee((l,r)=>{a.current&&(a.current.uniforms.uTime.value+=Math.min(r,.05),a.current.uniforms.uPixelRatio.value=Math.min(n.getPixelRatio(),2),a.current.uniforms.uReducedMotion.value=e?1:0)}),i.jsx("points",{geometry:o,frustumCulled:!1,children:i.jsx("shaderMaterial",{ref:a,vertexShader:Ct,fragmentShader:At,uniforms:s,transparent:!0,depthWrite:!1,blending:Q})})}const Nt=d.memo(jt),_e=5;function Le(t,e=0){const a=195+Math.random()*115,n=Math.random()*Math.PI*2,o=Math.acos(2*Math.random()-1),s=new z(a*Math.sin(o)*Math.cos(n),a*Math.cos(o),a*Math.sin(o)*Math.sin(n)),l=Math.abs(s.y/a)>.85?new z(1,0,0):new z(0,1,0),r=new z().crossVectors(s,l).normalize(),c=new z().crossVectors(s,r).normalize(),u=Math.random()*Math.PI*2,f=r.multiplyScalar(Math.cos(u)).add(c.multiplyScalar(Math.sin(u))).normalize();t.start.copy(s),t.dir.copy(f),t.speed=65+Math.random()*55,t.length=16+Math.random()*18,t.duration=.85+Math.random()*.7,t.elapsed=-e,t.active=!1,t.hue=Math.random()>.35?0:1}function kt({reducedMotion:t=!1}){const e=d.useRef([]),a=d.useMemo(()=>Array.from({length:_e},(o,s)=>{const l={start:new z,dir:new z,speed:80,length:22,duration:1.1,elapsed:0,active:!1,hue:0};return Le(l,1.8+s*3.6+Math.random()*4.5),l}),[]),n=d.useMemo(()=>a.map(o=>{const s=new Float32Array(6),l=new Float32Array(6),r=o.hue===0?new W("#eef7ff"):new W("#9be2ff");l[0]=0,l[1]=0,l[2]=0,l[3]=r.r,l[4]=r.g,l[5]=r.b;const c=new Ne;c.setAttribute("position",new Y(s,3)),c.setAttribute("color",new Y(l,3));const u=new dt({vertexColors:!0,transparent:!0,opacity:0,depthWrite:!1,blending:Q}),f=new mt(c,u);return f.frustumCulled=!1,{geo:c,mat:u,line:f}}),[a]);return d.useEffect(()=>()=>{n.forEach(({geo:o,mat:s})=>{o.dispose(),s.dispose()})},[n]),ee((o,s)=>{if(t)return;const l=Math.min(s,.05);for(let r=0;r<_e;r++){const c=a[r],u=n[r];if(c.elapsed+=l,c.elapsed<0){u.mat.opacity=0;continue}const f=c.elapsed/c.duration;if(f>=1){u.mat.opacity=0,Le(c,5.5+Math.random()*11);continue}const m=c.elapsed*c.speed,h=c.start.x+c.dir.x*m,g=c.start.y+c.dir.y*m,v=c.start.z+c.dir.z*m,x=c.length*Math.sin(f*Math.PI),w=h-c.dir.x*x,y=g-c.dir.y*x,p=v-c.dir.z*x,b=u.geo.attributes.position;b.setXYZ(0,w,y,p),b.setXYZ(1,h,g,v),b.needsUpdate=!0,u.mat.opacity=Math.sin(f*Math.PI)*.82}}),i.jsx("group",{name:"shooting-stars",children:n.map((o,s)=>i.jsx("primitive",{ref:l=>{e.current[s]=l},object:o.line},s))})}const Et=d.memo(kt),Dt=`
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
`,Ot=`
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
`,It=`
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
`,Gt=`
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
`,Vt=`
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
`,zt=`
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
`;function _t(){const e=document.createElement("canvas");e.width=512,e.height=512;const a=e.getContext("2d"),n=512*.5,o=a.createRadialGradient(n,n,0,n,n,n);o.addColorStop(0,"rgba(255, 248, 222, 0.92)"),o.addColorStop(.16,"rgba(255, 208, 118, 0.52)"),o.addColorStop(.36,"rgba(255, 142, 46, 0.2)"),o.addColorStop(.58,"rgba(186, 74, 24, 0.07)"),o.addColorStop(.78,"rgba(84, 34, 62, 0.024)"),o.addColorStop(1,"rgba(0, 0, 0, 0.0)"),a.fillStyle=o,a.fillRect(0,0,512,512);const s=new ke(e);return s.colorSpace=Ee,s.needsUpdate=!0,s}function Lt({radius:t=6.2,visible:e=!0,onSelect:a,onHover:n,reducedMotion:o=!1}){const s=d.useRef(null),l=d.useRef(null),r=d.useRef(null),c=d.useRef(null),u=d.useRef(null),f=d.useRef(0),m=d.useMemo(()=>({photosphere:new J(t,72,72),chromosphere:new J(t*1.045,56,56),corona:new J(t*1.56,56,56)}),[t]),h=d.useMemo(()=>_t(),[]),g=d.useMemo(()=>({uTime:{value:0}}),[]),v=d.useMemo(()=>({uTime:{value:0}}),[]),x=d.useMemo(()=>({uTime:{value:0}}),[]);d.useEffect(()=>()=>{m.photosphere.dispose(),m.chromosphere.dispose(),m.corona.dispose(),h.dispose()},[m,h]),ee((y,p)=>{const b=Math.min(p,.05),P=o?.15:1;if(f.current+=b*P,l.current&&(l.current.uniforms.uTime.value+=b*P),r.current&&(r.current.uniforms.uTime.value+=b*P),c.current&&(c.current.uniforms.uTime.value+=b*P),s.current&&!o&&(s.current.rotation.y+=b*.045),u.current&&!o){const M=f.current,C=t*(5.15+Math.sin(M*.55)*.14);u.current.scale.set(C,C,1),u.current.material.opacity=.62+Math.sin(M*.42+.8)*.06}});const w=t*5.15;return i.jsxs("group",{name:"sun-assembly",position:[0,0,0],children:[i.jsx("pointLight",{color:"#ffedd2",intensity:3,distance:0,decay:0}),i.jsxs("group",{ref:s,visible:e,children:[i.jsx("mesh",{geometry:m.photosphere,name:"sun-photosphere",onClick:y=>{y.stopPropagation(),a==null||a("sun")},onPointerOver:y=>{y.stopPropagation(),n==null||n("sun")},onPointerOut:y=>{y.stopPropagation(),n==null||n(p=>p==="sun"?null:p)},children:i.jsx("shaderMaterial",{ref:l,vertexShader:Dt,fragmentShader:Ot,uniforms:g,toneMapped:!0})}),i.jsx("mesh",{geometry:m.chromosphere,name:"sun-chromosphere",renderOrder:1,children:i.jsx("shaderMaterial",{ref:r,vertexShader:It,fragmentShader:Gt,uniforms:v,transparent:!0,depthWrite:!1,blending:Q,toneMapped:!1})})]}),i.jsx("mesh",{geometry:m.corona,name:"sun-corona",renderOrder:2,visible:e,children:i.jsx("shaderMaterial",{ref:c,vertexShader:Vt,fragmentShader:zt,uniforms:x,side:Xe,transparent:!0,depthWrite:!1,blending:Q,toneMapped:!1})}),i.jsx("sprite",{ref:u,name:"sun-atmospheric-glow",scale:[w,w,1],renderOrder:0,visible:e,children:i.jsx("spriteMaterial",{map:h,transparent:!0,opacity:.62,depthWrite:!1,blending:Q,toneMapped:!1})})]})}const Ft=d.memo(Lt),$t=6.2,De={id:"sun",name:"The Sun",shortName:"Sun",classification:"G-Type Main-Sequence Star",atmosphere:"Hydrogen (73%), Helium (25%), trace heavier elements",description:"The gravitational and radiative anchor of our Solar System, containing 99.86% of its total mass and sustaining every world in orbit.",accent:"#ffae42",radius:$t,focusDistance:21,minDistance:11.5,maxDistance:48,stats:[{label:"Diameter",value:"1,392,700 km"},{label:"Distance from Sun",value:"Center (0 AU)"},{label:"Orbital Period",value:"230M yrs (Galactic)"},{label:"Rotation Period",value:"25.4 Earth days"},{label:"Average Temp",value:"5,500 °C (surface)"},{label:"Known Moons",value:"8 Planets"}],facts:["Sunlight takes roughly 8 minutes and 20 seconds to reach Earth.","Every second, hydrogen fusion converts ~600 million tons into helium.","Its dynamic magnetic field drives the solar wind beyond Pluto."]},le=[{id:"mercury",name:"Mercury",shortName:"Mercury",classification:"Terrestrial Planet",atmosphere:"Ultra-thin exosphere (Oxygen, Sodium, Hydrogen, Helium)",description:"A dense, heavily cratered world orbiting closest to the Sun, swinging rapidly between scorching daylight and freezing shadow.",accent:"#c4beb6",radius:.62,orbitRadius:13.5,orbitSpeed:.52,orbitalPeriodDays:87.969,rotationSpeed:.14,axialTilt:.03,orbitInclination:0,initialAngle:.45,roughness:.94,bumpScale:.085,atmosphereColor:null,atmosphereStrength:0,focusDistance:3.4,minDistance:1.65,maxDistance:16,hitRadius:1.45,stats:[{label:"Diameter",value:"4,879 km"},{label:"Distance from Sun",value:"57.9M km"},{label:"Orbital Period",value:"88 Earth days"},{label:"Rotation Period",value:"58.6 Earth days"},{label:"Average Temp",value:"167 °C (-180 to 430 °C)"},{label:"Known Moons",value:"0"}],facts:["The smallest planet and the fastest world in the Solar System.","Its oversized iron core accounts for nearly 85% of its radius.","Despite its proximity to the Sun, water ice hides inside polar craters."]},{id:"venus",name:"Venus",shortName:"Venus",classification:"Terrestrial Planet",atmosphere:"Dense CO₂ (96.5%), Nitrogen (3.5%), sulfuric acid clouds",description:"Wrapped in thick reflective sulfuric clouds, Venus traps intense solar heat beneath a crushing carbon-dioxide atmosphere.",accent:"#e8c488",radius:1.05,orbitRadius:19,orbitSpeed:.38,orbitalPeriodDays:224.701,rotationSpeed:-.07,axialTilt:.05,orbitInclination:0,initialAngle:2.32,roughness:.86,bumpScale:.025,atmosphereColor:"#f0cc84",atmosphereStrength:.42,hasClouds:!0,cloudSpeedMultiplier:1.85,focusDistance:4.5,minDistance:2.45,maxDistance:20,hitRadius:1.65,stats:[{label:"Diameter",value:"12,104 km"},{label:"Distance from Sun",value:"108.2M km"},{label:"Orbital Period",value:"225 Earth days"},{label:"Rotation Period",value:"243 Earth days (retrograde)"},{label:"Average Temp",value:"465 °C"},{label:"Known Moons",value:"0"}],facts:["Rotates backward (retrograde) — the Sun rises in the west.","A single Venusian day is longer than its entire orbital year.","Surface atmospheric pressure equals 900 meters beneath Earth’s oceans."]},{id:"earth",name:"Earth",shortName:"Earth",classification:"Terrestrial Planet",atmosphere:"Nitrogen (78%), Oxygen (21%), Argon & CO₂ (1%)",description:"Our pale blue ocean world — shielded by a nitrogen-oxygen atmosphere, shifting weather decks, and a protective magnetosphere.",accent:"#58b4ff",radius:1.18,orbitRadius:25,orbitSpeed:.28,orbitalPeriodDays:365.256,rotationSpeed:.42,axialTilt:.409,orbitInclination:0,initialAngle:.95,roughness:.78,bumpScale:.045,atmosphereColor:"#58b4ff",atmosphereStrength:.62,hasClouds:!0,focusDistance:5.2,minDistance:2.85,maxDistance:22,hitRadius:1.8,moon:{radius:.28,orbitRadius:2.45,orbitSpeed:.85},stats:[{label:"Diameter",value:"12,742 km"},{label:"Distance from Sun",value:"149.6M km (1 AU)"},{label:"Orbital Period",value:"365.25 days"},{label:"Rotation Period",value:"23h 56m"},{label:"Average Temp",value:"15 °C"},{label:"Known Moons",value:"1"}],facts:["Liquid water covers roughly 71% of the planetary surface.","Its 23.4° axial tilt produces the recurring cycle of seasons.","Earth’s Moon stabilizes its axial wobble across geological eras."]},{id:"mars",name:"Mars",shortName:"Mars",classification:"Terrestrial Planet",atmosphere:"Thin CO₂ (95%), Nitrogen (2.8%), Argon (2%)",description:"A cold desert world colored by iron oxide dust, carved by ancient river valleys, immense canyons, and colossal dormant volcanoes.",accent:"#d97a54",radius:.82,orbitRadius:31.5,orbitSpeed:.21,orbitalPeriodDays:686.98,rotationSpeed:.38,axialTilt:.44,orbitInclination:0,initialAngle:4.18,roughness:.92,bumpScale:.09,atmosphereColor:"#d97a54",atmosphereStrength:.24,focusDistance:4,minDistance:2,maxDistance:18,hitRadius:1.55,stats:[{label:"Diameter",value:"6,779 km"},{label:"Distance from Sun",value:"227.9M km"},{label:"Orbital Period",value:"687 Earth days"},{label:"Rotation Period",value:"24h 37m"},{label:"Average Temp",value:"-65 °C"},{label:"Known Moons",value:"2"}],facts:["Home to Olympus Mons, the tallest volcano in the Solar System.","Valles Marineris stretches more than 4,000 kilometers across its equator.","Twin ice caps expand and recede with the Martian seasons."]},{id:"jupiter",name:"Jupiter",shortName:"Jupiter",classification:"Gas Giant",atmosphere:"Hydrogen (90%), Helium (10%), trace ammonia & methane",description:"The largest planet in the Solar System — banded by counter-flowing jet streams, towering ammonia clouds, and centuries-old storms.",accent:"#d6bea0",radius:3.2,orbitRadius:43,orbitSpeed:.125,orbitalPeriodDays:4332.589,rotationSpeed:.72,axialTilt:.055,orbitInclination:0,initialAngle:5.55,roughness:.84,bumpScale:.02,atmosphereColor:"#d6bea0",atmosphereStrength:.24,hasClouds:!0,cloudSpeedMultiplier:1.32,focusDistance:12.2,minDistance:6.2,maxDistance:38,hitRadius:3.6,moons:[{id:"io",radius:.14,orbitRadius:4,orbitSpeed:1.35,color:"#d9c47c",inclination:.04},{id:"europa",radius:.12,orbitRadius:4.45,orbitSpeed:1.02,color:"#d6d2c9",inclination:-.02},{id:"ganymede",radius:.19,orbitRadius:4.95,orbitSpeed:.72,color:"#a89c90",inclination:.03},{id:"callisto",radius:.16,orbitRadius:5.5,orbitSpeed:.48,color:"#7d756d",inclination:-.04}],stats:[{label:"Diameter",value:"139,820 km"},{label:"Distance from Sun",value:"778.5M km"},{label:"Orbital Period",value:"11.86 Earth yrs"},{label:"Rotation Period",value:"9h 56m"},{label:"Average Temp",value:"-110 °C"},{label:"Known Moons",value:"95"}],facts:["More than twice as massive as all other planets combined.","Its Great Red Spot is a high-pressure storm wider than Earth.","Fastest-spinning planet, completing a rotation in under 10 hours."]},{id:"saturn",name:"Saturn",shortName:"Saturn",classification:"Gas Giant",atmosphere:"Hydrogen (96%), Helium (3.2%), trace ammonia & methane",description:"A serene champagne-gold giant encircled by the most expansive and luminous ring system of water-ice particles in the Solar System.",accent:"#e6d4b0",radius:2.65,orbitRadius:56.5,orbitSpeed:.085,orbitalPeriodDays:10759.22,rotationSpeed:.66,axialTilt:.466,orbitInclination:0,initialAngle:2.75,roughness:.84,bumpScale:.01,atmosphereColor:"#e6d4b0",atmosphereStrength:.18,focusDistance:15.5,minDistance:8.2,maxDistance:46,hitRadius:3.4,rings:{innerRadius:3.55,outerRadius:6.75,style:"saturn"},moons:[{id:"titan",radius:.24,orbitRadius:7.55,orbitSpeed:.42,color:"#d9a45b",inclination:.08}],stats:[{label:"Diameter",value:"116,460 km"},{label:"Distance from Sun",value:"1.43B km"},{label:"Orbital Period",value:"29.45 Earth yrs"},{label:"Rotation Period",value:"10h 33m"},{label:"Average Temp",value:"-140 °C"},{label:"Known Moons",value:"146"}],facts:["Saturn’s main rings span 282,000 km yet are often only 10 meters thick.","Its mean density is lower than that of liquid water.","The Cassini Division is a 4,800 km gap sculpted by orbital resonance."]},{id:"uranus",name:"Uranus",shortName:"Uranus",classification:"Ice Giant",atmosphere:"Hydrogen (83%), Helium (15%), Methane (2.3%)",description:"A tranquil pale-cyan ice giant tipped nearly sideways on its axis, rolling around the Sun accompanied by delicate icy rings.",accent:"#8adbe6",radius:1.85,orbitRadius:69.5,orbitSpeed:.056,orbitalPeriodDays:30688.5,rotationSpeed:-.48,axialTilt:1.706,orbitInclination:0,initialAngle:.22,roughness:.8,bumpScale:0,atmosphereColor:"#8adbe6",atmosphereStrength:.3,focusDistance:9,minDistance:4.8,maxDistance:30,hitRadius:2.6,rings:{innerRadius:2.55,outerRadius:3.32,style:"uranus"},stats:[{label:"Diameter",value:"50,724 km"},{label:"Distance from Sun",value:"2.87B km"},{label:"Orbital Period",value:"84 Earth yrs"},{label:"Rotation Period",value:"17h 14m (retrograde)"},{label:"Average Temp",value:"-195 °C"},{label:"Known Moons",value:"28"}],facts:["Its 97.8° axial tilt gives each pole 42 years of continuous sunlight.","Trace methane in the upper atmosphere absorbs red light, creating cyan.","Records the coldest planetary atmospheric temperature (-224 °C)."]},{id:"neptune",name:"Neptune",shortName:"Neptune",classification:"Ice Giant",atmosphere:"Hydrogen (80%), Helium (19%), Methane (1.5%)",description:"The outermost major planet — a deep azure world swept by supersonic winds and delicate high-altitude methane ice clouds.",accent:"#5c93ff",radius:1.78,orbitRadius:81.5,orbitSpeed:.04,orbitalPeriodDays:60182,rotationSpeed:.52,axialTilt:.494,orbitInclination:0,initialAngle:3.85,roughness:.78,bumpScale:.01,atmosphereColor:"#3a7bff",atmosphereStrength:.38,focusDistance:8.6,minDistance:4.2,maxDistance:28,hitRadius:2.5,stats:[{label:"Diameter",value:"49,244 km"},{label:"Distance from Sun",value:"4.50B km"},{label:"Orbital Period",value:"164.8 Earth yrs"},{label:"Rotation Period",value:"16h 6m"},{label:"Average Temp",value:"-200 °C"},{label:"Known Moons",value:"16"}],facts:["The first planet discovered by mathematical prediction before observation.","Supersonic winds whip across its clouds at over 2,100 km/h.","It completed its first full orbit since discovery in July 2011."]}],te=[De,...le];function de(t){return t?t==="sun"?De:le.find(e=>e.id===t)||null:null}const Oe=Date.UTC(2026,0,1,0,0,0),Ie=864e5,Bt=Date.UTC(1900,0,1,0,0,0),Ut=Date.UTC(2200,0,1,0,0,0),me=(Bt-Oe)/Ie,he=(Ut-Oe)/Ie,se=0,je=[{id:"realtime",label:"Real Time",shortLabel:"Real",daysPerSec:1/86400},{id:"day",label:"1 Day / Second",shortLabel:"1D/s",daysPerSec:1},{id:"month",label:"1 Month / Second",shortLabel:"1M/s",daysPerSec:30.4375},{id:"year",label:"1 Year / Second",shortLabel:"1Y/s",daysPerSec:365.25},{id:"decade",label:"10 Years / Second",shortLabel:"10Y/s",daysPerSec:3652.5},{id:"century",label:"100 Years / Second",shortLabel:"100Y/s",daysPerSec:36525}],Wt="month";function qt(t){return je.find(e=>e.id===t)||je[2]}function Qe(t){return Math.max(me,Math.min(he,t))}function be(t){const e=new Date(Oe+t*Ie),a=e.getUTCFullYear(),n=e.toLocaleString("en-US",{month:"short",timeZone:"UTC"}).toUpperCase(),o=String(e.getUTCDate()).padStart(2,"0");return`${n} ${o}, ${a}`}function ye(t){return(t-me)/(he-me)*100}const fe=Math.PI*2;function et(t){const e=t%fe;return e<0?e+fe:e}function Fe(t,e){const a=t.orbitalPeriodDays||365.256;return et(t.initialAngle+fe*e/a)}function Yt(t){if(t.length<=1)return 0;const e=[...t].sort((n,o)=>n-o);let a=e[0]+fe-e[e.length-1];for(let n=1;n<e.length;n++){const o=e[n]-e[n-1];o>a&&(a=o)}return fe-a}function Xt(t){const e=le.map(o=>({id:o.id,name:o.shortName,accent:o.accent,angle:et(t[o.id]??o.initialAngle)})).sort((o,s)=>o.angle-s.angle);let a=null;const n=e.length;for(let o=0;o<n;o++)for(let s=n;s>=4;s--){const l=[];for(let f=0;f<s;f++)l.push(e[(o+f)%n]);const c=Yt(l.map(f=>f.angle))*180/Math.PI;(s>=5&&c<=42||s===4&&c<=26)&&(!a||s>a.planets.length||s===a.planets.length&&c<a.spanDeg)&&(a={key:l.map(f=>f.id).sort().join("-"),label:s>=6?`Rare ${s}-Planet Alignment`:s===5?"Major 5-Planet Alignment":"4-Planet Conjunction",spanDeg:Math.round(c),planets:l.map(({id:f,name:m,accent:h})=>({id:f,name:m,accent:h}))})}return a}const Ht=`
  varying vec2 vLocalXY;

  void main() {
    vLocalXY = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,Kt=`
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
`;function Zt({planetId:t,radius:e,initialAngle:a=0,anglesRef:n,isActive:o=!1,visible:s=!0,segments:l=256}){const r=d.useRef(null),c=d.useMemo(()=>Math.min(.68,Math.max(.32,e*.0085)),[e]),u=d.useMemo(()=>.38+Math.min(.14,e*.0016),[e]),f=d.useMemo(()=>new He(e-c,e+c,l,1),[e,c,l]),m=d.useMemo(()=>({uRadius:{value:e},uHalfWidth:{value:c},uPlanetAngle:{value:a},uBaseOpacity:{value:u}}),[e,c,a,u]);return d.useEffect(()=>()=>{f.dispose()},[f]),ee((h,g)=>{var p;if(!r.current)return;const v=Math.min(g,.05),x=(p=n==null?void 0:n.current)==null?void 0:p[t];typeof x=="number"&&(r.current.uniforms.uPlanetAngle.value=x);const w=o?Math.min(.95,u+.42):u,y=r.current.uniforms.uBaseOpacity.value;r.current.uniforms.uBaseOpacity.value+=(w-y)*Math.min(1,v*8)}),i.jsx("mesh",{geometry:f,rotation:[-Math.PI/2,0,0],position:[0,0,0],visible:s,frustumCulled:!1,renderOrder:1,children:i.jsx("shaderMaterial",{ref:r,vertexShader:Ht,fragmentShader:Kt,uniforms:m,transparent:!0,side:Ke,depthWrite:!1,blending:Q})})}const Jt=d.memo(Zt);function Qt(t){let e=t>>>0;return()=>(e=e*1664525+1013904223>>>0,e/4294967296)}function V(t,e=0,a=1){return t<e?e:t>a?a:t}function re(t,e,a){return t+(e-t)*a}function j(t,e,a){const n=V((a-t)/(e-t));return n*n*(3-2*n)}function O(t,e,a){const n=V(a);return[re(t[0],e[0],n),re(t[1],e[1],n),re(t[2],e[2],n)]}function $(t){const e=Qt(t),a=new Uint8Array(512),n=new Float32Array(256);for(let r=0;r<256;r++)n[r]=e(),a[r]=r;for(let r=255;r>0;r--){const c=Math.floor(e()*(r+1)),u=a[r];a[r]=a[c],a[c]=u}for(let r=0;r<256;r++)a[r+256]=a[r];function o(r,c){return n[a[a[r&255]+(c&255)&255]]}function s(r,c,u){const f=Math.floor(r),m=Math.floor(c),h=r-f,g=c-m,v=h*h*(3-2*h),x=g*g*(3-2*g),w=(f%u+u)%u,y=(w+1)%u,p=o(w,m),b=o(y,m),P=o(w,m+1),M=o(y,m+1);return re(re(p,b,v),re(P,M,v),x)}function l(r,c,u=6,f=3,m=5){let h=0,g=.5,v=0,x=u,w=f;for(let y=0;y<m;y++)h+=g*s(r*x,c*w,x),v+=g,g*=.5,x*=2,w*=2;return h/v}return{fbm:l,rng:e}}function H(t,e,a){const n=document.createElement("canvas");n.width=t,n.height=e;const o=n.getContext("2d"),s=o.createImageData(t,e),l=s.data;for(let r=0;r<e;r++){const c=r/(e-1);for(let u=0;u<t;u++){const f=u/t,m=(r*t+u)*4,[h,g,v,x=255]=a(f,c,u,r);l[m]=V(h,0,255),l[m+1]=V(g,0,255),l[m+2]=V(v,0,255),l[m+3]=V(x,0,255)}}return o.putImageData(s,0,0),n}function B(t,e=!0,a=8){const n=new ke(t);return n.wrapS=Je,n.wrapT=Ze,n.anisotropy=a,n.generateMipmaps=!0,n.minFilter=ht,n.magFilter=ft,e&&(n.colorSpace=Ee),n.needsUpdate=!0,n}function xe(t,e,a,n,o,s,l={}){const{darkAlpha:r=.44,rimAlpha:c=.34,rimColor:u="212, 208, 200",floorColor:f="38, 35, 34",ejectaRays:m=!1}=l,h=t.getContext("2d"),g=e?e.getContext("2d"):null,v=t.width,x=t.height;for(let w=0;w<n;w++){const y=a()*v,p=28+a()*(x-56),b=o+Math.pow(a(),1.7)*(s-o);for(const P of[0,y<b*2.5?v:y>v-b*2.5?-v:null]){if(P===null)continue;const M=y+P;if(m&&b>s*.58){const T=6+Math.floor(a()*5);h.save(),h.translate(M,p);for(let R=0;R<T;R++){const A=R/T*Math.PI*2+(a()-.5)*.4,k=b*(2+a()*1.6),L=h.createLinearGradient(0,0,Math.cos(A)*k,Math.sin(A)*k);L.addColorStop(0,`rgba(${u}, 0.22)`),L.addColorStop(1,`rgba(${u}, 0)`),h.strokeStyle=L,h.lineWidth=Math.max(1,b*.14),h.beginPath(),h.moveTo(Math.cos(A)*b*.9,Math.sin(A)*b*.9),h.lineTo(Math.cos(A)*k,Math.sin(A)*k),h.stroke()}h.restore()}const C=h.createRadialGradient(M,p,b*.08,M,p,b);if(C.addColorStop(0,`rgba(${f}, ${r})`),C.addColorStop(.68,`rgba(${f}, ${r*.55})`),C.addColorStop(.88,`rgba(${u}, ${c})`),C.addColorStop(1,"rgba(0, 0, 0, 0)"),h.fillStyle=C,h.beginPath(),h.arc(M,p,b,0,Math.PI*2),h.fill(),g){const T=g.createRadialGradient(M,p,b*.05,M,p,b);T.addColorStop(0,"rgba(18, 18, 18, 0.78)"),T.addColorStop(.68,"rgba(58, 58, 58, 0.42)"),T.addColorStop(.88,"rgba(248, 248, 248, 0.62)"),T.addColorStop(1,"rgba(128, 128, 128, 0)"),g.fillStyle=T,g.beginPath(),g.arc(M,p,b,0,Math.PI*2),g.fill()}}}}function ea(t){switch(t){case"mercury":{const{fbm:e,rng:a}=$(1103),{fbm:n}=$(1117),o=H(1024,512,(l,r)=>{const c=e(l,r,8,4,6),u=e(l+.14,r,18,9,4),f=n(l,r,36,18,3),m=j(.18,.86,c*.58+u*.28+f*.14);return O([64,63,68],[190,186,178],m)}),s=H(1024,512,(l,r)=>{const c=V(e(l,r,10,5,5)*.6+n(l,r,32,16,4)*.4)*205+24;return[c,c,c]});return xe(o,s,a,28,14,34,{darkAlpha:.42,rimAlpha:.36,ejectaRays:!0}),xe(o,s,a,170,2,12,{darkAlpha:.45,rimAlpha:.32}),{map:B(o,!0),bumpMap:B(s,!1)}}case"venus":{const{fbm:e}=$(2207),{fbm:a}=$(2221),{fbm:n}=$(2251),o=H(1024,512,(r,c)=>{const u=c-.5,f=Math.abs(u)*.32,m=(e(r+f,c,4,2,4)-.5)*.15,h=Math.sin((c+m)*Math.PI*10)*.5+.5,g=a(r+f+m*.85,c,10,5,5),v=V(h*.44+g*.56);let x=O([142,96,44],[234,198,128],v);return x=O(x,[248,228,178],j(.58,.94,g)*.48),x}),s=H(1024,512,(r,c)=>{const u=a(r,c,8,4,4)*210+22;return[u,u,u]}),l=H(1024,512,(r,c)=>{const u=Math.abs(c-.5),f=(n(r+u*.4,c,6,3,4)-.5)*.12,m=n(r+u*.5+f,c,12,6,4);return[250,232,182,j(.42,.82,m)*145]});return{map:B(o,!0),bumpMap:B(s,!1),cloudMap:B(l,!0)}}case"earth":{const{fbm:e}=$(3307),{fbm:a}=$(3329),{fbm:n}=$(3373),{rng:o}=$(3377),s=2048,l=1024,r=document.createElement("canvas");r.width=s,r.height=l;const c=r.getContext("2d"),u=c.createImageData(s,l),f=document.createElement("canvas");f.width=s,f.height=l;const m=f.getContext("2d"),h=m.createImageData(s,l),g=document.createElement("canvas");g.width=s,g.height=l;const v=g.getContext("2d"),x=v.createImageData(s,l),w=document.createElement("canvas");w.width=1024,w.height=512;const y=w.getContext("2d"),p=y.createImageData(1024,512);for(let M=0;M<l;M++){const C=M/(l-1),T=Math.abs(C-.5)*2;for(let R=0;R<s;R++){const A=R/s,k=(M*s+R)*4,L=e(A,C,6,3,6),_=a(A,C,24,12,4),S=L*.84+_*.16,N=j(.76,.9,T+(_-.5)*.12);let E,D,I;if(S<.51){const K=j(.3,.51,S),ae=O([6,22,64],[14,66,138],K);E=O(ae,[36,134,192],j(.47,.51,S)),D=36,I=76}else{const K=j(.51,.85,S),ae=j(.08,.42,T)*(1-j(.42,.68,T)),U=O([28,72,38],[68,108,52],_),q=O([148,124,80],[188,158,108],_);let Z=O(U,q,ae*j(.32,.72,_));Z=O(Z,[118,108,96],j(.52,.82,K)),E=O(Z,[228,234,244],j(.8,.96,K)),D=re(108,248,K),I=220}if(E=O(E,[232,238,246],N),N>.3&&(I=re(I,192,N),D=re(D,155,N)),u.data[k]=V(E[0],0,255),u.data[k+1]=V(E[1],0,255),u.data[k+2]=V(E[2],0,255),u.data[k+3]=255,h.data[k]=h.data[k+1]=h.data[k+2]=V(D,0,255),h.data[k+3]=255,x.data[k]=x.data[k+1]=x.data[k+2]=V(I,0,255),x.data[k+3]=255,(R&1)===0&&(M&1)===0){const K=R>>1,U=((M>>1)*1024+K)*4;let q=0;if(S>=.515&&S<.67&&T<.72&&N<.25){const Z=j(.67,.518,S),we=1-j(.46,.72,T),ne=j(.56,.82,n(A,C,18,9,4));ne>.04&&o()>.54&&(q=ne*(.45+.55*Z)*we*(.45+o()*.55))}p.data[U]=V(q*255,0,255),p.data[U+1]=V(q*198,0,255),p.data[U+2]=V(q*116,0,255),p.data[U+3]=255}}}c.putImageData(u,0,0),m.putImageData(h,0,0),v.putImageData(x,0,0),y.putImageData(p,0,0);const{fbm:b}=$(3391),P=H(1024,512,(M,C)=>{const T=(b(M,C,4,2,3)-.5)*.095,R=b(M+T,C,10,5,5),A=b(M-T*.6,C+.12,22,11,3);return[244,249,255,j(.45,.78,R*.76+A*.24)*204]});return{map:B(r,!0),bumpMap:B(f,!1),roughnessMap:B(g,!1),cloudMap:B(P,!0),nightMap:B(w,!0)}}case"mars":{const{fbm:e,rng:a}=$(4409),{fbm:n}=$(4423),o=H(1024,512,(l,r)=>{const c=Math.abs(r-.5)*2,u=e(l,r,6,3,6),f=n(l,r,24,12,4),m=e(l+.31,r+.18,12,6,3),h=j(.2,.82,u*.66+f*.22+m*.12);let g=O([96,40,24],[206,102,58],h);const v=j(.58,.86,e(l+.41,r+.12,4,2,4));g=O(g,[68,30,22],v*.48),g=O(g,[226,156,108],j(.68,.95,f)*.3);const x=(l-.44)/.11,w=(r-.54+Math.sin(l*38)*.008)/.018,y=Math.exp(-(x*x*.9+w*w*1.4));g=O(g,[56,22,16],y*.68);const p=j(.84,.94,c+(f-.5)*.09);return O(g,[234,226,220],p)}),s=H(1024,512,(l,r)=>{let c=V(e(l,r,10,5,5)*.62+n(l,r,28,14,4)*.38);const u=(l-.44)/.11,f=(r-.54+Math.sin(l*38)*.008)/.018;c-=Math.exp(-(u*u*.9+f*f*1.4))*.38;const m=(l-.24)/.04,h=(r-.42)/.055;c+=Math.exp(-(m*m+h*h)*1.6)*.42;const g=V(c)*240;return[g,g,g]});return xe(o,s,a,95,2.5,16,{darkAlpha:.32,rimAlpha:.24,floorColor:"62, 26, 18",rimColor:"220, 148, 104"}),{map:B(o,!0),bumpMap:B(s,!1)}}case"jupiter":{const{fbm:e}=$(5507),{fbm:a}=$(5521),{fbm:n}=$(5563),o=[[108,86,70],[214,188,152],[168,106,68],[232,218,194],[136,84,56],[204,156,114],[182,118,76],[124,102,86]],s=H(1024,512,(r,c)=>{const u=(e(r,c,10,7,5)-.5)*.046,f=(a(r+u*2.4,c,22,12,4)-.5)*.024,h=V(c+u+f)*o.length*1.85,g=Math.floor(h)%o.length,v=(g+1)%o.length,x=h-Math.floor(h);let w=O(o[g],o[v],j(.05,.95,x));const y=j(.68,1,Math.abs(c-.5)*2);w=O(w,[92,86,84],y*.52);const p=(r-.62)/.058,b=(c-.63)/.036,P=Math.sqrt(p*p+b*b);if(P<1.25){const M=j(1.25,.2,P),C=Math.sin(P*10.5+f*16)*.5+.5,T=O([156,62,42],[220,128,86],C*.62);w=O(w,T,M*.9)}for(const[M,C]of[[.22,.71],[.39,.71],[.81,.69]]){const T=Math.hypot((r-M)/.018,(c-C)/.012);T<1&&(w=O(w,[238,228,212],j(1,.15,T)*.68))}return w}),l=H(1024,512,(r,c)=>{const u=n(r,c,14,10,4),f=Math.sin(c*Math.PI*12)*.5+.5;return[244,228,206,j(.56,.88,u)*f*72]});return{map:B(s,!0),cloudMap:B(l,!0)}}case"saturn":{const{fbm:e}=$(6607),a=H(1024,512,(n,o)=>{const s=(e(n,o,8,5,4)-.5)*.014,l=V(o+s),r=Math.sin(l*Math.PI*18)*.24+Math.sin(l*Math.PI*40+.6)*.12+Math.sin(l*Math.PI*74+1.4)*.05+.5;let c=O([158,134,98],[238,222,184],V(r));const u=j(.68,1,Math.abs(o-.5)*2);return c=O(c,[118,112,102],u*.56),c});return{map:B(a,!0)}}case"uranus":{const{fbm:e}=$(7703),a=H(1024,512,(n,o)=>{const s=e(n,o,8,4,4),l=Math.sin(o*Math.PI*9)*.35+Math.sin(o*Math.PI*20)*.12+.5,r=V(l*.58+s*.42);let c=O([108,194,212],[202,240,246],r);const u=j(.55,1,Math.abs(o-.5)*2);return c=O(c,[212,244,248],u*.24),c});return{map:B(a,!0)}}case"neptune":{const{fbm:e}=$(8807),{fbm:a}=$(8831),n=H(1024,512,(o,s)=>{const l=(e(o,s,8,4,4)-.5)*.055,r=Math.sin((s+l)*Math.PI*12)*.5+.5,c=a(o+l*1.4,s,18,8,4);let u=O([16,42,138],[52,114,228],r*.56+c*.44);const f=(o-.42)/.048,m=(s-.58)/.032,h=Math.hypot(f,m);h<1.1&&(u=O(u,[10,24,88],j(1.1,.2,h)*.72));const g=j(.7,.93,a(o*1.3+l,s,24,8,3));return u=O(u,[188,222,255],g*.46),u});return{map:B(n,!0)}}default:return{}}}function ta(){const{fbm:t,rng:e}=$(9907),a=H(512,256,(o,s)=>{const l=j(.18,.86,t(o,s,8,4,5));return O([84,86,92],[198,200,206],l)}),n=H(512,256,(o,s)=>{const l=t(o,s,10,5,4)*200+28;return[l,l,l]});return xe(a,n,e,58,2,10,{darkAlpha:.36,rimAlpha:.26}),{map:B(a,!0),bumpMap:B(n,!1)}}function aa(t="saturn"){const n=document.createElement("canvas");n.width=1024,n.height=8;const o=n.getContext("2d"),s=o.createImageData(1024,8),l=s.data;for(let c=0;c<1024;c++){const u=c/1023;let f=220,m=200,h=168,g=0;if(t==="saturn"){const v=j(0,.03,u)*(1-j(.06,.08,u))*.08,x=j(.08,.13,u)*(1-j(.22,.25,u))*.26,w=j(.24,.28,u)*(1-j(.56,.59,u))*.92,y=1-Math.exp(-Math.pow((u-.848)/.008,2))*.85,p=j(.66,.7,u)*(1-j(.9,.925,u))*.62*y,b=Math.exp(-Math.pow((u-.962)/.006,2))*.34,P=.74+.14*Math.sin(u*210)+.08*Math.sin(u*460+1.3)+.04*Math.cos(u*780);g=(v+x+w+p+b)*V(P,.35,1);const M=V(.28+.38*Math.sin(u*44)+.22*Math.cos(u*136)+.12*Math.sin(u*260)),C=O([152,128,102],[242,228,202],M);f=C[0],m=C[1],h=C[2]}else{const v=Math.exp(-Math.pow((u-.26)/.05,2))*.18,x=Math.exp(-Math.pow((u-.54)/.035,2))*.14,w=Math.exp(-Math.pow((u-.78)/.045,2))*.32;g=v+x+w,f=166,m=224,h=240}for(let v=0;v<8;v++){const x=(v*1024+c)*4;l[x]=f,l[x+1]=m,l[x+2]=h,l[x+3]=V(g*255,0,255)}}o.putImageData(s,0,0);const r=new ke(n);return r.colorSpace=Ee,r.wrapS=Ze,r.wrapT=Je,r.anisotropy=8,r.needsUpdate=!0,r}const na=`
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
`,oa=`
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
`,sa=`
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`,ra=`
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
`,ia=`
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`,ca=`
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
`;function la(t,e,a=128){const n=new He(t,e,a,1),o=n.attributes.position,s=n.attributes.uv,l=e-t;for(let r=0;r<o.count;r++){const c=o.getX(r),u=o.getY(r),f=Math.sqrt(c*c+u*u);s.setXY(r,(f-t)/l,.5)}return s.needsUpdate=!0,n}function ua({planet:t,positionsRef:e,anglesRef:a,effectiveSpeedRef:n,isFocused:o=!1,isHovered:s=!1,visible:l=!0,onSelect:r,onHover:c,reducedMotion:u=!1}){const f=d.useRef(null),m=d.useRef(null),h=d.useRef(null),g=d.useRef(null),v=d.useRef(null),x=d.useRef(null),w=d.useRef([]),y=d.useRef(t.initialAngle),p=d.useMemo(()=>ea(t.id),[t.id]),b=d.useMemo(()=>t.moon?ta():null,[t.moon]),P=d.useMemo(()=>t.rings?aa(t.rings.style):null,[t.rings]),M=d.useMemo(()=>{const S=t.radius>=1.5?80:64;return{sphere:new J(t.radius,S,S),nightLights:p.nightMap?new J(t.radius*1.004,S,S):null,hit:new J(t.hitRadius||t.radius*1.4,16,16),clouds:t.hasClouds?new J(t.radius*1.018,S,S):null,atmosphere:t.atmosphereColor?new J(t.radius*1.065,48,48):null,moon:t.moon?new J(t.moon.radius,32,32):null,extraMoons:t.moons?t.moons.map(N=>new J(N.radius,20,20)):null,ring:t.rings?la(t.rings.innerRadius,t.rings.outerRadius,144):null}},[t,p.nightMap]),C=d.useMemo(()=>p.nightMap?{uNightMap:{value:p.nightMap}}:null,[p.nightMap]),T=d.useMemo(()=>t.atmosphereColor?{uColor:{value:new W(t.atmosphereColor)},uStrength:{value:t.atmosphereStrength}}:null,[t.atmosphereColor,t.atmosphereStrength]),R=d.useRef(null),A=d.useMemo(()=>P&&t.rings?{uMap:{value:P},uPlanetCenter:{value:new z},uPlanetRadius:{value:t.radius},uOpacity:{value:t.rings.style==="saturn"?.96:.7}}:null,[P,t.rings,t.radius]);d.useEffect(()=>()=>{Object.values(p).forEach(S=>S&&S.dispose()),b&&Object.values(b).forEach(S=>S&&S.dispose()),P&&P.dispose(),Object.entries(M).forEach(([S,N])=>{S==="extraMoons"&&Array.isArray(N)?N.forEach(E=>E.dispose()):N&&typeof N.dispose=="function"&&N.dispose()})},[p,b,P,M]),d.useEffect(()=>{const S=Math.cos(y.current)*t.orbitRadius,N=Math.sin(y.current)*t.orbitRadius;f.current&&f.current.position.set(S,0,N),e!=null&&e.current&&(e.current[t.id]=new z(S,0,N))},[t.id,t.orbitRadius,e]),ee((S,N)=>{var ae;const E=Math.min(N,.05),D=u?.15:1,I=n?n.current:1,K=Math.min(I,2.5);if(f.current){const U=a!=null&&a.current&&typeof a.current[t.id]=="number"?a.current[t.id]:y.current;y.current=U;const q=Math.cos(U)*t.orbitRadius,Z=Math.sin(U)*t.orbitRadius;f.current.position.set(q,0,Z),(ae=e==null?void 0:e.current)!=null&&ae[t.id]&&e.current[t.id].set(q,0,Z),R.current&&R.current.uniforms.uPlanetCenter.value.set(q,0,Z)}if(m.current){const U=s&&!o&&!u?1.08:1,q=m.current.scale.x+(U-m.current.scale.x)*Math.min(1,E*9);m.current.scale.setScalar(q)}if(h.current&&(h.current.rotation.y+=t.rotationSpeed*E*D*K,g.current&&(g.current.rotation.y=h.current.rotation.y)),v.current){const U=t.cloudSpeedMultiplier||1.18;v.current.rotation.y+=t.rotationSpeed*U*E*D*K}x.current&&t.moon&&(x.current.rotation.y+=t.moon.orbitSpeed*E*D*I),t.moons&&w.current.length&&t.moons.forEach((U,q)=>{const Z=w.current[q];Z&&(Z.rotation.y+=U.orbitSpeed*E*D*I)})});const k=S=>{S.stopPropagation(),c==null||c(t.id)},L=S=>{S.stopPropagation(),c==null||c(N=>N===t.id?null:N)},_=S=>{S.stopPropagation(),r==null||r(t.id)};return i.jsx("group",{rotation:[t.orbitInclination,0,0],name:`${t.id}-orbit-plane`,children:i.jsxs("group",{ref:f,name:`planet-${t.id}`,visible:l,children:[i.jsx("mesh",{geometry:M.hit,onPointerOver:k,onPointerOut:L,onClick:_,children:i.jsx("meshBasicMaterial",{transparent:!0,opacity:0,depthWrite:!1,colorWrite:!1})}),i.jsxs("group",{ref:m,rotation:[0,0,t.axialTilt],children:[i.jsx("mesh",{ref:h,geometry:M.sphere,name:`${t.id}-surface`,onPointerOver:k,onPointerOut:L,onClick:_,children:i.jsx("meshStandardMaterial",{map:p.map,bumpMap:p.bumpMap||null,bumpScale:t.bumpScale||0,roughnessMap:p.roughnessMap||null,roughness:p.roughnessMap?1:t.roughness,metalness:0})}),M.nightLights&&C&&i.jsx("mesh",{ref:g,geometry:M.nightLights,name:`${t.id}-night-lights`,children:i.jsx("shaderMaterial",{vertexShader:na,fragmentShader:oa,uniforms:C,transparent:!0,depthWrite:!1,blending:Q})}),M.clouds&&p.cloudMap&&i.jsx("mesh",{ref:v,geometry:M.clouds,name:`${t.id}-clouds`,children:i.jsx("meshStandardMaterial",{map:p.cloudMap,transparent:!0,opacity:.86,depthWrite:!1,roughness:.9,metalness:0})}),M.atmosphere&&T&&i.jsx("mesh",{geometry:M.atmosphere,name:`${t.id}-atmosphere`,children:i.jsx("shaderMaterial",{vertexShader:ia,fragmentShader:ca,uniforms:T,transparent:!0,depthWrite:!1,blending:Q})}),M.ring&&A&&i.jsx("mesh",{geometry:M.ring,rotation:[-Math.PI/2,0,0],name:`${t.id}-rings`,children:i.jsx("shaderMaterial",{ref:R,vertexShader:sa,fragmentShader:ra,uniforms:A,transparent:!0,side:Ke,depthWrite:!1})})]}),t.moon&&M.moon&&b&&i.jsx("group",{ref:x,name:`${t.id}-moon-orbit`,children:i.jsx("mesh",{geometry:M.moon,position:[t.moon.orbitRadius,.22,0],name:`${t.id}-moon`,children:i.jsx("meshStandardMaterial",{map:b.map,bumpMap:b.bumpMap,bumpScale:.03,roughness:.96,metalness:0})})}),t.moons&&M.extraMoons&&t.moons.map((S,N)=>i.jsx("group",{rotation:[S.inclination||0,N*1.65,0],name:`${t.id}-moon-${S.id}-plane`,children:i.jsx("group",{ref:E=>{w.current[N]=E},children:i.jsx("mesh",{geometry:M.extraMoons[N],position:[S.orbitRadius,0,0],name:`${t.id}-moon-${S.id}`,children:i.jsx("meshStandardMaterial",{color:S.color,roughness:.88,metalness:.04})})})},S.id))]})})}const da=d.memo(ua);function ma(t){let e=t>>>0;return()=>(e=e*1664525+1013904223>>>0,e/4294967296)}function ha({count:t=1100,innerRadius:e=33.8,outerRadius:a=36.8,effectiveSpeedRef:n,visible:o=!0,reducedMotion:s=!1}){const l=d.useRef(null),r=d.useRef(null),c=d.useMemo(()=>new pt(1,0),[]),u=d.useMemo(()=>new gt({color:"#a8a29a",roughness:.94,metalness:.08}),[]),f=d.useMemo(()=>{const m=ma(73319),h=new vt,g=new W,v=["#6e6a66","#8a8278","#5c5856","#9b8d7e","#78736d"],x=[],w=[];for(let y=0;y<t;y++){const p=m()*Math.PI*2,b=(m()+m())*.5,P=e+b*(a-e),M=(m()-.5)*1.15*(1-Math.abs(b-.5)),C=.042+Math.pow(m(),2.8)*.145;h.position.set(Math.cos(p)*P,M,Math.sin(p)*P),h.rotation.set(m()*Math.PI,m()*Math.PI,m()*Math.PI),h.scale.set(C*(.65+m()*.7),C*(.55+m()*.65),C*(.65+m()*.7)),h.updateMatrix(),x.push(h.matrix.clone()),g.set(v[Math.floor(m()*v.length)]),g.offsetHSL(0,0,(m()-.5)*.08),w.push(g.clone())}return{matrices:x,colors:w}},[t,e,a]);return d.useEffect(()=>{const m=l.current;if(m){for(let h=0;h<f.matrices.length;h++)m.setMatrixAt(h,f.matrices[h]),m.setColorAt(h,f.colors[h]);m.instanceMatrix.needsUpdate=!0,m.instanceColor&&(m.instanceColor.needsUpdate=!0)}},[f]),d.useEffect(()=>()=>{c.dispose(),u.dispose()},[c,u]),ee((m,h)=>{if(!r.current)return;const g=Math.min(h,.05),v=s?.15:1,x=n?n.current:1;r.current.rotation.y+=g*.048*v*x}),i.jsx("group",{ref:r,name:"main-asteroid-belt",visible:o,children:i.jsx("instancedMesh",{ref:l,args:[c,u,t],frustumCulled:!1})})}const fa=d.memo(ha);function pa({positionsRef:t,targetDaysRef:e,visualDaysRef:a,isScrubbingRef:n,dateDisplayRef:o,sliderRef:s,sliderFillRef:l,daysPerSec:r=30.4375,paused:c=!1,selectedId:u=null,hoveredId:f=null,alignedIds:m=null,showOrbits:h=!0,onSelect:g,onHover:v,onAlignmentChange:x,onReachBoundary:w,reducedMotion:y=!1}){const p=d.useRef(Object.fromEntries(le.map(A=>[A.id,Fe(A,(a==null?void 0:a.current)??0)]))),b=d.useRef(c?0:1),P=d.useRef(0),M=d.useRef(0),C=d.useRef(null),T=d.useRef(!1);ee((A,k)=>{const L=Math.min(k,.05),_=y?.25:1;if(!c&&!(n!=null&&n.current)&&e){const D=e.current+r*L*_,I=Qe(D);e.current=I,I===he||I===me?T.current||(T.current=!0,w==null||w(I===he?"max":"min")):T.current=!1}if(a&&e){const D=e.current-a.current;if(Math.abs(D)>5e-4){const I=n!=null&&n.current?16:9;a.current+=D*(1-Math.exp(-I*L))}else a.current=e.current}const S=a?a.current:0;for(let D=0;D<le.length;D++){const I=le[D];p.current[I.id]=Fe(I,S)}const N=c?0:Math.min(2.6,Math.max(.45,Math.log10(Math.max(1,r)+1)*.72+.35));b.current+=(N-b.current)*(1-Math.exp(-6*L)),Math.abs(N-b.current)<.002&&(b.current=N);const E=performance.now();if(E-P.current>60&&(P.current=E,o!=null&&o.current&&(o.current.textContent=be(S)),!(n!=null&&n.current)&&(s!=null&&s.current)&&(s.current.value=String(Math.round(S))),l!=null&&l.current)){const D=Math.max(0,Math.min(100,ye(S)));l.current.style.width=`${D.toFixed(2)}%`}if(E-M.current>240){M.current=E;const D=Xt(p.current),I=D?D.key:null;I!==C.current&&(C.current=I,x==null||x(D))}});const R=!!u;return i.jsxs("group",{name:"solar-system-planets",children:[i.jsx("ambientLight",{color:"#182c52",intensity:R?.42:.32}),i.jsx("hemisphereLight",{args:["#1d3868","#050812",R?.28:.22]}),i.jsx(fa,{count:1100,innerRadius:33.8,outerRadius:36.8,effectiveSpeedRef:b,visible:!R,reducedMotion:y}),le.map(A=>{const k=u===A.id,L=!!(m&&m.has(A.id));return i.jsxs("group",{children:[i.jsx(Jt,{planetId:A.id,radius:A.orbitRadius,initialAngle:A.initialAngle,anglesRef:p,isActive:k||f===A.id||L,visible:h&&!R}),i.jsx(da,{planet:A,positionsRef:t,anglesRef:p,effectiveSpeedRef:b,isFocused:k,isHovered:f===A.id,visible:!R||k,onSelect:g,onHover:v,reducedMotion:y})]},A.id)})]})}const $e=new z(0,96,170),ue=new z(0,72,126),ce=new z(0,0,0),oe=new z,pe=new z,Ce=new z,Be=new z,Ue=new z(0,1,0),We=new z,Ae=new z;function ga({selectedId:t=null,positionsRef:e,onClearSelection:a,reducedMotion:n=!1}){const o=d.useRef(null),{camera:s,gl:l}=Me(),r=d.useRef(!n),c=d.useRef(0),u=d.useRef(!1),f=d.useRef(!1),m=d.useRef(0),h=d.useRef(!1),g=d.useRef(null);d.useEffect(()=>{n?(s.position.copy(ue),r.current=!1):s.position.copy($e),o.current&&(o.current.target.copy(ce),o.current.update()),s.lookAt(ce)},[s,n]),d.useEffect(()=>{g.current!==t&&(g.current=t,r.current=!1,f.current=!0,h.current=!1)},[t]),d.useEffect(()=>{const y=l.domElement,p=()=>{t?a==null||a(null):(r.current=!1,f.current=!0)};return y.addEventListener("dblclick",p),()=>y.removeEventListener("dblclick",p)},[l.domElement,t,a]),ee((y,p)=>{var C;const b=Math.min(p,.05),P=o.current;if(!P)return;const M=de(t);if(r.current){c.current=Math.min(1,c.current+b*.4);const T=1-Math.pow(1-c.current,3);s.position.lerpVectors($e,ue,T),P.target.lerp(ce,1-Math.exp(-5*b)),c.current>=1&&(r.current=!1)}else if(M){if(M.id==="sun")oe.copy(ce);else{const T=(C=e==null?void 0:e.current)==null?void 0:C[M.id];T?oe.copy(T):oe.copy(ce)}if(h.current&&!f.current?(Ae.subVectors(oe,We),s.position.add(Ae),P.target.add(Ae)):P.target.lerp(oe,1-Math.exp(-5.5*b)),We.copy(oe),h.current=!0,f.current&&!u.current){const T=M.focusDistance||8;M.id==="sun"?pe.set(T*.35,T*.42,T*.85):(Ce.copy(oe).negate().normalize(),Be.crossVectors(Ue,Ce).normalize(),pe.copy(oe).addScaledVector(Ce,T*.62).addScaledVector(Be,T*.72).addScaledVector(Ue,T*.32));const R=1-Math.exp(-4.2*b);s.position.lerp(pe,R),s.position.distanceTo(pe)<.12&&P.target.distanceTo(oe)<.08&&(f.current=!1)}}else if(f.current&&!u.current){const T=1-Math.exp(-3.6*b);s.position.lerp(ue,T),P.target.lerp(ce,T),s.position.distanceTo(ue)<.18&&P.target.distanceTo(ce)<.08&&(s.position.copy(ue),P.target.copy(ce),f.current=!1)}u.current?(m.current=0,P.autoRotate=!1):!n&&!r.current&&!M?(m.current+=b,P.autoRotate=m.current>4):P.autoRotate=!1,P.update()});const v=de(t),x=(v==null?void 0:v.minDistance)??12,w=(v==null?void 0:v.maxDistance)??265;return i.jsx(ct,{ref:o,makeDefault:!0,enableDamping:!0,dampingFactor:.05,enablePan:!t,panSpeed:.62,screenSpacePanning:!0,enableRotate:!0,rotateSpeed:.55,enableZoom:!0,zoomSpeed:.78,minDistance:x,maxDistance:w,autoRotate:!n&&!t,autoRotateSpeed:.14,onStart:()=>{r.current=!1,f.current=!1,u.current=!0},onEnd:()=>{u.current=!1,m.current=0}})}const ge=new z,qe=new z,Re=new z,ve=new z,Ye=new z;function va({hoveredId:t=null,selectedId:e=null,positionsRef:a,labelRef:n}){const{camera:o,size:s}=Me(),l=d.useRef(!1);return ee(()=>{var y;const r=n==null?void 0:n.current;if(!r)return;const u=!!(t&&t!==e)?de(t):null;if(!u){l.current&&(l.current=!1,r.classList.remove("is-visible"));return}if(u.id==="sun")ge.set(0,0,0);else{const p=(y=a==null?void 0:a.current)==null?void 0:y[u.id];if(!p){r.classList.remove("is-visible"),l.current=!1;return}ge.copy(p)}Ye.set(0,1,0).applyQuaternion(o.quaternion);const f=u.rings?u.rings.outerRadius*.72:u.radius;if(qe.copy(ge).addScaledVector(Ye,f),Re.copy(ge).project(o),ve.copy(qe).project(o),Re.z>1||ve.z>1){r.classList.remove("is-visible"),l.current=!1;return}const m=(ve.x*.5+.5)*s.width,h=(-ve.y*.5+.5)*s.height,g=(-Re.y*.5+.5)*s.height,v=Math.max(16,Math.min(28,Math.abs(g-h)*.25+14)),x=Math.max(58,Math.min(s.height-108,h-v)),w=Math.max(92,Math.min(s.width-92,m));r.style.transform=`translate3d(${w.toFixed(1)}px, ${x.toFixed(1)}px, 0) translate(-50%, -100%)`,l.current||(l.current=!0,r.classList.add("is-visible"))}),null}function xa({positionsRef:t,hoverLabelRef:e,targetDaysRef:a,visualDaysRef:n,isScrubbingRef:o,dateDisplayRef:s,sliderRef:l,sliderFillRef:r,daysPerSec:c=30.4375,selectedId:u=null,hoveredId:f=null,alignedIds:m=null,paused:h=!1,showOrbits:g=!0,onSelect:v,onHover:x,onAlignmentChange:w,onReachBoundary:y,reducedMotion:p=!1}){return i.jsxs(i.Fragment,{children:[i.jsx("color",{attach:"background",args:["#000000"]}),i.jsx("fogExp2",{attach:"fog",args:["#02030c",72e-5]}),i.jsx(wt,{}),i.jsx(Tt,{reducedMotion:p}),i.jsx(Nt,{count:340,reducedMotion:p}),i.jsx(Et,{reducedMotion:p}),i.jsx(Ft,{radius:6.2,visible:!u||u==="sun",onSelect:v,onHover:x,reducedMotion:p}),i.jsx(pa,{positionsRef:t,targetDaysRef:a,visualDaysRef:n,isScrubbingRef:o,dateDisplayRef:s,sliderRef:l,sliderFillRef:r,daysPerSec:c,selectedId:u,hoveredId:f,alignedIds:m,paused:h,showOrbits:g,onSelect:v,onHover:x,onAlignmentChange:w,onReachBoundary:y,reducedMotion:p}),i.jsx(ga,{selectedId:u,positionsRef:t,onClearSelection:v,reducedMotion:p}),i.jsx(va,{hoveredId:f,selectedId:u,positionsRef:t,labelRef:e})]})}function ba({body:t,onClose:e,onSelect:a}){const n=t?te.findIndex(r=>r.id===t.id):-1,o=n>=0?te[(n-1+te.length)%te.length]:null,s=n>=0?te[(n+1)%te.length]:null,l=n===0?"STAR":n>0?`${String(n).padStart(2,"0")} / 08`:"";return i.jsx("aside",{className:`info-panel${t?" is-open":""}`,"aria-label":t?`${t.name} information`:"Planet information","aria-hidden":!t,children:t&&i.jsxs("div",{className:"info-panel-inner",children:[i.jsxs("header",{className:"info-panel-header",children:[i.jsxs("div",{className:"info-eyebrow",children:[i.jsx("span",{className:"info-accent-dot",style:{backgroundColor:t.accent,boxShadow:`0 0 12px ${t.accent}`}}),i.jsx("span",{children:t.classification})]}),i.jsxs("div",{className:"info-header-right",children:[i.jsx("span",{className:"info-index",children:l}),i.jsx("button",{type:"button",className:"info-close-btn",onClick:e,"aria-label":"Return to Solar System overview",children:"×"})]})]}),i.jsx("h2",{className:"info-title",children:t.name}),i.jsx("p",{className:"info-description",children:t.description}),i.jsxs("section",{className:"info-section","aria-label":"Telemetry",children:[i.jsx("span",{className:"info-section-title",children:"Orbital & Physical Data"}),i.jsx("div",{className:"info-stats-grid",children:t.stats.map(r=>i.jsxs("div",{className:"info-stat",children:[i.jsx("span",{className:"info-stat-label",children:r.label}),i.jsx("span",{className:"info-stat-value",children:r.value})]},r.label))})]}),t.atmosphere&&i.jsxs("section",{className:"info-section","aria-label":"Atmosphere",children:[i.jsx("span",{className:"info-section-title",children:"Atmosphere"}),i.jsx("div",{className:"info-atmosphere",style:{borderLeftColor:t.accent},children:i.jsx("p",{className:"info-atmosphere-text",children:t.atmosphere})})]}),i.jsxs("section",{className:"info-section","aria-label":"Notable observations",children:[i.jsx("span",{className:"info-section-title",children:"Key Observations"}),i.jsx("div",{className:"info-facts",children:t.facts.map(r=>i.jsx("p",{className:"info-fact",children:r},r))})]}),i.jsxs("footer",{className:"info-nav",children:[i.jsxs("button",{type:"button",className:"info-nav-btn",onClick:()=>o&&a(o.id),children:["← ",o==null?void 0:o.shortName]}),i.jsx("button",{type:"button",className:"info-nav-btn info-nav-overview",onClick:e,children:"Overview"}),i.jsxs("button",{type:"button",className:"info-nav-btn",onClick:()=>s&&a(s.id),children:[s==null?void 0:s.shortName," →"]})]})]},t.id)})}function ya({selectedId:t,hoveredId:e,showOrbits:a,soundEnabled:n,onSelect:o,onHover:s,onToggleOrbits:l,onToggleSound:r}){const c=u=>{const f=t===u.id,m=e===u.id&&!f;return i.jsxs("button",{type:"button",className:`dock-body-btn${f?" is-active":""}${m?" is-hovered":""}`,onClick:()=>o(f?null:u.id),onMouseEnter:()=>s==null?void 0:s(u.id),onMouseLeave:()=>s==null?void 0:s(h=>h===u.id?null:h),"aria-pressed":f,title:u.name,children:[i.jsx("span",{className:"dock-body-dot",style:{backgroundColor:u.accent,boxShadow:f||m?`0 0 11px ${u.accent}`:"none"}}),i.jsx("span",{className:"dock-body-label",children:u.shortName}),f&&i.jsx("span",{className:"dock-active-indicator",style:{backgroundColor:u.accent,boxShadow:`0 0 8px ${u.accent}`},"aria-hidden":"true"})]},u.id)};return i.jsxs("nav",{className:"solar-dock","aria-label":"Solar System navigation and controls",children:[i.jsxs("div",{className:"dock-bodies",role:"group","aria-label":"Celestial bodies",children:[c(De),i.jsx("span",{className:"dock-mini-divider","aria-hidden":"true"}),le.map(c)]}),i.jsx("div",{className:"dock-divider","aria-hidden":"true"}),i.jsxs("div",{className:"dock-actions",children:[i.jsx("button",{type:"button",className:`dock-action-btn${a?" is-active":""}`,onClick:l,"aria-pressed":a,title:"Toggle orbital rings",children:"Orbits"}),i.jsxs("button",{type:"button",className:`dock-action-btn dock-sound-btn${n?" is-active":""}`,onClick:r,"aria-pressed":n,"aria-label":n?"Mute cosmic audio":"Enable cosmic audio",title:n?"Mute cosmic audio":"Enable cosmic audio",children:[i.jsxs("span",{className:`sound-bars${n?" is-playing":""}`,"aria-hidden":"true",children:[i.jsx("span",{}),i.jsx("span",{}),i.jsx("span",{})]}),i.jsx("span",{children:n?"Audio":"Muted"})]})]})]})}function Ma({hidden:t=!1,paused:e=!1,speedId:a="month",dateDisplayRef:n,sliderRef:o,sliderFillRef:s,onTogglePause:l,onReset:r,onChangeSpeed:c,onScrubStart:u,onScrubChange:f,onScrubEnd:m}){const h=be(se),g=ye(se);return i.jsxs("section",{className:`time-machine${t?" is-hidden":""}${e?"":" is-playing"}`,"aria-label":"Cosmic Time Machine","aria-hidden":t,children:[i.jsxs("div",{className:"tm-header",children:[i.jsxs("div",{className:"tm-title-wrap",children:[i.jsx("span",{className:"tm-title-dot","aria-hidden":"true"}),i.jsx("h2",{className:"tm-title",children:"COSMIC TIME MACHINE"}),i.jsx("span",{className:"tm-model-note",title:"Simplified circular orbital approximation referenced to Jan 01, 2026 UTC — not a long-term precision ephemeris.",children:"Simplified Model"})]}),i.jsxs("div",{className:"tm-date-wrap","aria-live":"off",children:[i.jsx("span",{className:"tm-date-label",children:"SIM DATE"}),i.jsx("span",{ref:n,className:"tm-date-value",children:h})]})]}),i.jsxs("div",{className:"tm-slider-wrap",children:[i.jsx("span",{className:"tm-year-bound",children:"1900"}),i.jsxs("div",{className:"tm-track-container",children:[i.jsx("div",{className:"tm-track-bg",children:i.jsx("div",{ref:s,className:"tm-track-fill",style:{width:`${g.toFixed(2)}%`}})}),i.jsx("span",{className:"tm-epoch-tick",style:{left:`${g.toFixed(2)}%`},title:"Reference Epoch: Jan 01, 2026","aria-hidden":"true"}),i.jsx("input",{ref:o,type:"range",className:"tm-slider",min:Math.round(me),max:Math.round(he),step:1,defaultValue:se,"aria-label":"Simulation timeline from 1900 to 2200",onPointerDown:u,onPointerUp:m,onPointerCancel:m,onBlur:m,onChange:v=>f(Number(v.target.value))})]}),i.jsx("span",{className:"tm-year-bound",children:"2200"})]}),i.jsxs("div",{className:"tm-controls",children:[i.jsxs("div",{className:"tm-transport",children:[i.jsx("button",{type:"button",className:`tm-btn tm-play-btn${e?"":" is-active"}`,onClick:l,"aria-label":e?"Play time simulation":"Pause time simulation",title:e?"Play (Space)":"Pause (Space)",children:e?"Play":"Pause"}),i.jsx("button",{type:"button",className:"tm-btn",onClick:r,title:"Reset to Jan 01, 2026 reference epoch",children:"Reset Time"})]}),i.jsx("div",{className:"tm-speeds",role:"group","aria-label":"Time simulation speed",children:je.map(v=>i.jsx("button",{type:"button",className:`tm-speed-btn${a===v.id?" is-active":""}`,onClick:()=>c(v.id),title:v.label,"aria-pressed":a===v.id,children:v.shortLabel},v.id))})]})]})}class wa extends d.Component{constructor(e){super(e),this.state={hasError:!1}}static getDerivedStateFromError(){return{hasError:!0}}componentDidCatch(e){console.error("[COSMOS 3D] Rendering error:",e)}render(){return this.state.hasError?i.jsxs("div",{className:"cosmos-error-screen",role:"alert",children:[i.jsx("p",{children:"WebGL could not be initialized on this device."}),i.jsx("p",{style:{opacity:.55,fontSize:10},children:"Please enable hardware acceleration or try a modern browser."})]}):this.props.children}}const tt="cosmos-sound-enabled",Sa={sun:146.83,mercury:220,venus:246.94,earth:293.66,mars:329.63,jupiter:196,saturn:261.63,uranus:369.99,neptune:440};function Pa(){try{return window.sessionStorage.getItem(tt)==="true"}catch{return!1}}function Ta(t){try{window.sessionStorage.setItem(tt,t?"true":"false")}catch{}}class Ca{constructor(){this.ctx=null,this.masterGain=null,this.ambientGain=null,this.sfxGain=null,this.reverbNode=null,this.enabled=!1,this.initialized=!1,this.suspendTimer=null,this.lastSfxTime={}}hasSavedSessionPreference(){return Pa()}createSpaceImpulse(e){const n=Math.floor(e.sampleRate*2.6),o=e.createBuffer(2,n,e.sampleRate);for(let s=0;s<2;s++){const l=o.getChannelData(s);for(let r=0;r<n;r++){const c=Math.pow(1-r/n,2.8);l[r]=(Math.random()*2-1)*c*.42}}return o}createSeamlessWindBuffer(e){const n=e.sampleRate*6,o=Math.floor(e.sampleRate*.6),s=new Float32Array(n+o);let l=0,r=0,c=0;for(let m=0;m<s.length;m++){const h=Math.random()*2-1;l=.997*l+h*.029,r=.985*r+h*.032,c=.95*c+h*.048,s[m]=(l+r+c+h*.012)*.16}const u=e.createBuffer(1,n,e.sampleRate),f=u.getChannelData(0);for(let m=0;m<n;m++)if(m<o){const h=m/o;f[m]=s[m]*h+s[n+m]*(1-h)}else f[m]=s[m];return u}init(){if(this.initialized)return!0;try{const e=window.AudioContext||window.webkitAudioContext;if(!e)return!1;const a=new e,n=a.createGain();n.gain.value=0,n.connect(a.destination);const o=a.createConvolver();o.buffer=this.createSpaceImpulse(a);const s=a.createGain();s.gain.value=.34,o.connect(s),s.connect(n);const l=a.createGain();l.gain.value=.56,l.connect(n),l.connect(o);const r=a.createGain();r.gain.value=.42,r.connect(n),r.connect(o);const c=a.createBiquadFilter();c.type="lowpass",c.frequency.value=285,c.Q.value=.75,c.connect(l);const u=a.createOscillator(),f=a.createGain();u.type="sine",u.frequency.value=.048,f.gain.value=115,u.connect(f),f.connect(c.frequency),u.start(),[{freq:36.71,type:"sine",gain:.24,detune:0},{freq:73.42,type:"sine",gain:.22,detune:-3},{freq:110,type:"triangle",gain:.11,detune:4},{freq:146.83,type:"sine",gain:.085,detune:-5},{freq:220,type:"sine",gain:.045,detune:6},{freq:164.81,type:"sine",gain:.032,detune:2.5}].forEach((x,w)=>{const y=a.createOscillator(),p=a.createGain();if(y.type=x.type,y.frequency.value=x.freq,y.detune.value=x.detune,p.gain.value=x.gain,w>=3){const b=a.createOscillator(),P=a.createGain();b.type="sine",b.frequency.value=.03+w*.011,P.gain.value=x.gain*.45,b.connect(P),P.connect(p.gain),b.start()}y.connect(p),p.connect(c),y.start()});const h=a.createBufferSource();h.buffer=this.createSeamlessWindBuffer(a),h.loop=!0;const g=a.createBiquadFilter();g.type="bandpass",g.frequency.value=210,g.Q.value=.65;const v=a.createGain();return v.gain.value=.14,h.connect(g),g.connect(v),v.connect(l),h.start(),this.ctx=a,this.masterGain=n,this.ambientGain=l,this.sfxGain=r,this.reverbNode=o,this.initialized=!0,!0}catch{return!1}}canPlaySfx(e,a=90){if(!this.enabled||!this.ctx||!this.sfxGain)return!1;const n=performance.now(),o=this.lastSfxTime[e]||0;return n-o<a?!1:(this.lastSfxTime[e]=n,!0)}setEnabled(e,{persist:a=!0}={}){if(this.enabled=!!e,a&&Ta(this.enabled),this.suspendTimer&&(clearTimeout(this.suspendTimer),this.suspendTimer=null),this.enabled){if(!this.init())return this.enabled=!1,!1;this.ctx.state==="suspended"&&this.ctx.resume().catch(()=>{});const n=this.ctx.currentTime;this.masterGain.gain.cancelScheduledValues(n),this.masterGain.gain.setValueAtTime(this.masterGain.gain.value,n),this.masterGain.gain.linearRampToValueAtTime(.3,n+1.25),this.playToggleOn()}else if(this.ctx&&this.masterGain){const n=this.ctx.currentTime;this.masterGain.gain.cancelScheduledValues(n),this.masterGain.gain.setValueAtTime(this.masterGain.gain.value,n),this.masterGain.gain.linearRampToValueAtTime(0,n+.72),this.suspendTimer=window.setTimeout(()=>{!this.enabled&&this.ctx&&this.ctx.state==="running"&&this.ctx.suspend().catch(()=>{})},820)}return this.enabled}playToggleOn(){if(!(!this.ctx||!this.sfxGain))try{const e=this.ctx.currentTime,a=this.ctx.createOscillator(),n=this.ctx.createGain();a.type="sine",a.frequency.setValueAtTime(293.66,e),a.frequency.exponentialRampToValueAtTime(440,e+.28),n.gain.setValueAtTime(1e-4,e),n.gain.linearRampToValueAtTime(.14,e+.04),n.gain.exponentialRampToValueAtTime(1e-4,e+.55),a.connect(n),n.connect(this.sfxGain),a.start(e),a.stop(e+.6)}catch{}}playSelectPlanet(e){if(this.canPlaySfx("select",100))try{const a=Sa[e]||293.66,n=this.ctx.currentTime;[1,1.5].forEach((o,s)=>{const l=this.ctx.createOscillator(),r=this.ctx.createGain();l.type="sine",l.frequency.setValueAtTime(a*o,n);const c=s===0?.16:.065;r.gain.setValueAtTime(1e-4,n),r.gain.linearRampToValueAtTime(c,n+.03+s*.025),r.gain.exponentialRampToValueAtTime(1e-4,n+.68+s*.22),l.connect(r),r.connect(this.sfxGain),l.start(n),l.stop(n+.95)})}catch{}}playEnterExploration(){if(this.canPlaySfx("explore",180))try{const e=this.ctx.currentTime,a=this.ctx.createOscillator(),n=this.ctx.createBiquadFilter(),o=this.ctx.createGain();a.type="triangle",a.frequency.setValueAtTime(73.42,e),a.frequency.exponentialRampToValueAtTime(110,e+.72),n.type="lowpass",n.frequency.setValueAtTime(180,e),n.frequency.exponentialRampToValueAtTime(520,e+.55),n.frequency.exponentialRampToValueAtTime(160,e+1.15),o.gain.setValueAtTime(1e-4,e),o.gain.linearRampToValueAtTime(.18,e+.18),o.gain.exponentialRampToValueAtTime(1e-4,e+1.2),a.connect(n),n.connect(o),o.connect(this.sfxGain),a.start(e),a.stop(e+1.25)}catch{}}playReturnOverview(){if(this.canPlaySfx("overview",180))try{const e=this.ctx.currentTime,a=this.ctx.createOscillator(),n=this.ctx.createBiquadFilter(),o=this.ctx.createGain();a.type="sine",a.frequency.setValueAtTime(146.83,e),a.frequency.exponentialRampToValueAtTime(73.42,e+.78),n.type="lowpass",n.frequency.setValueAtTime(420,e),n.frequency.exponentialRampToValueAtTime(140,e+.85),o.gain.setValueAtTime(1e-4,e),o.gain.linearRampToValueAtTime(.14,e+.08),o.gain.exponentialRampToValueAtTime(1e-4,e+.92),a.connect(n),n.connect(o),o.connect(this.sfxGain),a.start(e),a.stop(e+.96)}catch{}}playPanelOpen(){if(this.canPlaySfx("panel-open",140))try{const e=this.ctx.currentTime,a=this.ctx.createOscillator(),n=this.ctx.createGain();a.type="sine",a.frequency.setValueAtTime(523.25,e),a.frequency.exponentialRampToValueAtTime(659.25,e+.18),n.gain.setValueAtTime(1e-4,e),n.gain.linearRampToValueAtTime(.055,e+.025),n.gain.exponentialRampToValueAtTime(1e-4,e+.34),a.connect(n),n.connect(this.sfxGain),a.start(e),a.stop(e+.36)}catch{}}playPanelClose(){if(this.canPlaySfx("panel-close",140))try{const e=this.ctx.currentTime,a=this.ctx.createOscillator(),n=this.ctx.createGain();a.type="sine",a.frequency.setValueAtTime(392,e),a.frequency.exponentialRampToValueAtTime(261.63,e+.22),n.gain.setValueAtTime(1e-4,e),n.gain.linearRampToValueAtTime(.045,e+.02),n.gain.exponentialRampToValueAtTime(1e-4,e+.3),a.connect(n),n.connect(this.sfxGain),a.start(e),a.stop(e+.32)}catch{}}playNavClick(){if(this.canPlaySfx("nav",60))try{const e=this.ctx.currentTime,a=this.ctx.createOscillator(),n=this.ctx.createGain();a.type="triangle",a.frequency.setValueAtTime(640,e),a.frequency.exponentialRampToValueAtTime(320,e+.055),n.gain.setValueAtTime(1e-4,e),n.gain.linearRampToValueAtTime(.075,e+.008),n.gain.exponentialRampToValueAtTime(1e-4,e+.08),a.connect(n),n.connect(this.sfxGain),a.start(e),a.stop(e+.09)}catch{}}}const X=new Ca;function Aa(){const[t,e]=d.useState(()=>typeof window<"u"&&window.matchMedia?window.matchMedia("(prefers-reduced-motion: reduce)").matches:!1);return d.useEffect(()=>{if(!window.matchMedia)return;const a=window.matchMedia("(prefers-reduced-motion: reduce)"),n=o=>e(o.matches);return a.addEventListener("change",n),()=>a.removeEventListener("change",n)},[]),t}function Ra(){const[t,e]=d.useState(!1),[a,n]=d.useState(null),[o,s]=d.useState(null),[l,r]=d.useState(!1),[c,u]=d.useState(Wt),[f,m]=d.useState(!0),[h,g]=d.useState(!1),[v,x]=d.useState(null),w=d.useRef({}),y=d.useRef(null),p=d.useRef(null),b=d.useRef(se),P=d.useRef(se),M=d.useRef(!1),C=d.useRef(null),T=d.useRef(null),R=d.useRef(null),A=Aa(),k=d.useMemo(()=>qt(c),[c]),L=d.useMemo(()=>v?new Set(v.planets.map(G=>G.id)):null,[v]);d.useEffect(()=>{p.current=a},[a]);const _=de(a),S=de(o),N=d.useCallback(()=>{g(G=>{const F=!G;return X.setEnabled(F),F})},[]),E=d.useRef(null);d.useEffect(()=>()=>{X.setEnabled(!1,{persist:!1}),E.current&&clearTimeout(E.current)},[]);const D=d.useCallback(G=>{const F=p.current;if(s(null),n(G),E.current&&(clearTimeout(E.current),E.current=null),!G){F&&(X.playReturnOverview(),X.playPanelClose());return}X.playSelectPlanet(G),F?F!==G&&X.playNavClick():(X.playEnterExploration(),E.current=window.setTimeout(()=>{X.playPanelOpen(),E.current=null},140))},[]),I=d.useCallback(()=>{const G=!!p.current;s(null),n(null),G&&(X.playReturnOverview(),X.playPanelClose())},[]),K=d.useCallback(()=>{X.playNavClick(),r(G=>!G)},[]),ae=d.useCallback(G=>{X.playNavClick(),u(G)},[]),U=d.useCallback(()=>{X.playNavClick(),m(G=>!G)},[]),q=d.useCallback(()=>{X.playNavClick(),b.current=se,C.current&&(C.current.textContent=be(se)),T.current&&(T.current.value=String(se)),R.current&&(R.current.style.width=`${ye(se).toFixed(2)}%`)},[]),Z=d.useCallback(()=>{M.current=!0},[]),we=d.useCallback(G=>{const F=Qe(G);b.current=F,C.current&&(C.current.textContent=be(F)),R.current&&(R.current.style.width=`${ye(F).toFixed(2)}%`)},[]),ne=d.useCallback(()=>{M.current=!1},[]);d.useEffect(()=>(window.addEventListener("pointerup",ne),window.addEventListener("pointercancel",ne),()=>{window.removeEventListener("pointerup",ne),window.removeEventListener("pointercancel",ne)}),[ne]);const at=d.useCallback(()=>{r(!0)},[]),nt=d.useCallback(()=>{X.playNavClick(),r(!0)},[]);d.useEffect(()=>(document.body.style.cursor=o?"pointer":"",()=>{document.body.style.cursor=""}),[o]),d.useEffect(()=>{const G=F=>{var Ge;if(!(((Ge=F.target)==null?void 0:Ge.tagName)==="INPUT"&&(F.key==="ArrowLeft"||F.key==="ArrowRight"))){if(F.key==="Escape")I();else if(F.key===" ")F.preventDefault(),K();else if(F.key==="ArrowRight"||F.key==="ArrowLeft"){const Ve=p.current,rt=Ve?te[(te.findIndex(it=>it.id===Ve)+(F.key==="ArrowRight"?1:-1)+te.length)%te.length].id:"sun";D(rt)}}};return window.addEventListener("keydown",G),()=>window.removeEventListener("keydown",G)},[I,D,K]);const ot=a?"explore":"solar-system",st=_?`EXPLORING / ${_.shortName.toUpperCase()}`:l?"SOLAR SYSTEM / PAUSED":"SOLAR SYSTEM / LIVE";return i.jsx(wa,{children:i.jsxs("main",{className:`cosmos-space-root view-${ot}${t?" is-ready":""}`,"aria-label":"COSMOS 3D Solar System",children:[i.jsx(lt,{dpr:[1,2],camera:{fov:50,near:.1,far:1200,position:[0,96,170]},gl:{antialias:!0,alpha:!1,powerPreference:"high-performance",toneMapping:xt,toneMappingExposure:1.08},onPointerMissed:()=>{a&&I()},onCreated:({gl:G})=>{G.setClearColor("#000000",1),requestAnimationFrame(()=>e(!0))},children:i.jsx(xa,{positionsRef:w,hoverLabelRef:y,targetDaysRef:b,visualDaysRef:P,isScrubbingRef:M,dateDisplayRef:C,sliderRef:T,sliderFillRef:R,daysPerSec:k.daysPerSec,selectedId:a,hoveredId:o,alignedIds:L,paused:l,showOrbits:f,onSelect:D,onHover:s,onAlignmentChange:x,onReachBoundary:at,reducedMotion:A})}),i.jsxs("header",{className:"hud-top-left",children:[i.jsxs("button",{type:"button",className:`cosmos-brand${a?" is-hidden":""}`,onClick:I,tabIndex:a?-1:0,"aria-hidden":!!a,title:"Solar System overview",children:[i.jsxs("svg",{className:"cosmos-logo-mark",width:"18",height:"18",viewBox:"0 0 24 24",fill:"none","aria-hidden":"true",children:[i.jsx("circle",{cx:"12",cy:"12",r:"2.6",fill:"currentColor"}),i.jsx("ellipse",{cx:"12",cy:"12",rx:"10",ry:"4.2",transform:"rotate(-24 12 12)",stroke:"currentColor",strokeWidth:"1.2",strokeOpacity:"0.65"})]}),i.jsx("span",{className:"cosmos-wordmark",children:"COSMOS"})]}),i.jsx("button",{type:"button",className:`back-to-system-btn${a?" is-visible":""}`,onClick:I,tabIndex:a?0:-1,"aria-hidden":!a,"aria-label":"Back to Solar System view",children:"← BACK TO SOLAR SYSTEM"})]}),i.jsx("div",{className:`alignment-toast${v&&!a?" is-visible":""}`,role:"status","aria-live":"polite",children:v&&i.jsxs(i.Fragment,{children:[i.jsxs("div",{className:"alignment-main",children:[i.jsx("span",{className:"alignment-label",children:v.label}),i.jsxs("span",{className:"alignment-span",children:["within ",v.spanDeg,"°"]})]}),i.jsx("div",{className:"alignment-planets",children:v.planets.map(G=>i.jsxs("span",{className:"alignment-planet-chip",children:[i.jsx("span",{className:"alignment-chip-dot",style:{backgroundColor:G.accent,boxShadow:`0 0 8px ${G.accent}`}}),G.name]},G.id))}),!l&&i.jsx("button",{type:"button",className:"alignment-pause-btn",onClick:nt,children:"Pause to Inspect"})]})}),i.jsxs("div",{className:"hud-top-right",children:[i.jsxs("div",{className:`hud-status${l&&!a?" is-paused":""}`,role:"status","aria-live":"polite",children:[i.jsx("span",{className:"hud-status-dot",style:_?{backgroundColor:_.accent,boxShadow:`0 0 10px ${_.accent}`}:void 0,"aria-hidden":"true"}),i.jsx("span",{className:"hud-status-text",children:st})]}),i.jsx("a",{className:"hud-nav-link",href:"../index.html",title:"Replay cinematic intro",children:"Intro"})]}),i.jsx("div",{ref:y,className:"planet-hover-label","aria-hidden":"true",children:S&&o!==a&&i.jsxs(i.Fragment,{children:[i.jsxs("div",{className:"planet-hover-card",children:[i.jsx("span",{className:"hover-dot",style:{backgroundColor:S.accent,boxShadow:`0 0 10px ${S.accent}`}}),i.jsxs("div",{className:"planet-hover-meta",children:[i.jsx("span",{className:"planet-hover-name",children:S.name}),i.jsx("span",{className:"planet-hover-type",children:S.classification})]})]}),i.jsx("span",{className:"planet-hover-stem",style:{background:`linear-gradient(to bottom, ${S.accent}, transparent)`}})]})}),i.jsxs("div",{className:`control-guide${a?" is-hidden":""}`,"aria-hidden":!!a,children:[i.jsxs("span",{className:"guide-item",children:[i.jsx("kbd",{className:"guide-key",children:"Drag"})," Rotate"]}),i.jsx("span",{className:"guide-sep","aria-hidden":"true"}),i.jsxs("span",{className:"guide-item",children:[i.jsx("kbd",{className:"guide-key",children:"Scroll"})," Zoom"]}),i.jsx("span",{className:"guide-sep","aria-hidden":"true"}),i.jsxs("span",{className:"guide-item",children:[i.jsx("kbd",{className:"guide-key",children:"Click"})," Explore"]})]}),i.jsx(ba,{body:_,onClose:I,onSelect:D}),i.jsx(Ma,{hidden:!!a,paused:l,speedId:c,dateDisplayRef:C,sliderRef:T,sliderFillRef:R,onTogglePause:K,onReset:q,onChangeSpeed:ae,onScrubStart:Z,onScrubChange:we,onScrubEnd:ne}),i.jsx(ya,{selectedId:a,hoveredId:o,showOrbits:f,soundEnabled:h,onSelect:D,onHover:s,onToggleOrbits:U,onToggleSound:N})]})})}ut.createRoot(document.getElementById("root")).render(i.jsx(d.StrictMode,{children:i.jsx(Ra,{})}));
