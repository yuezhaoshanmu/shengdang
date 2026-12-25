import { comets } from "./comet.js";
import { wishFlight } from "./wishFlight.js";
import { starWriting } from "./starWriting.js";
import { shimmer } from "./shimmer.js";
import { lace } from "./lace.js";
import { auroraSkyShader, createNoiseTexture } from "./veil.js";
import { flight } from "./flight.js";
import { prisms } from "./prisms.js";
import { orbitLight } from "./orbitLight.js";
import * as T from "three";
import { diadem } from "./diadem.js";
import { lake } from "./lake.js";
import { filigree } from "./filigree.js";
import { LIGHTING, PALETTE, TIMELINE } from "./config.js";

const tau = Math.PI * 2,
  { sin, cos } = Math;

// Procedural night-studio environment map for radiant ruby, gold & crystal silver ornaments
function createNightEnvMap(renderer) {
  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, "#05122a");
  grad.addColorStop(0.45, "#123454");
  grad.addColorStop(0.65, "#062b22");
  grad.addColorStop(1.0, "#020611");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const spots = [
    [64, 40, 28, "rgba(255,238,195,0.92)"],
    [188, 36, 24, "rgba(255,214,140,0.85)"],
    [128, 22, 20, "rgba(255,246,225,0.96)"],
    [32, 74, 18, "rgba(48,200,140,0.52)"],
    [216, 78, 18, "rgba(90,175,230,0.55)"],
    [120, 82, 16, "rgba(255,218,145,0.55)"],
  ];
  for (const [x, y, r, col] of spots) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.mapping = T.EquirectangularReflectionMapping;
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

// Restored 102 luminous ruby, warm-gold & icy-silver 3D PBR ornaments matching original tree distribution
function buildOrnaments(parent, envMap) {
  let seed = 17734;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const group = new T.Group();
  parent.add(group);

  const hemi = new T.HemisphereLight(0xe5f0ff, 0x0d4a3a, 1.05);
  const key = new T.DirectionalLight(0xffefc8, 2.0);
  key.position.set(-3.0, 5.2, 4.6);
  const fill = new T.DirectionalLight(0xffd28a, 0.85);
  fill.position.set(3.2, 2.6, 3.8);
  const rim = new T.DirectionalLight(0x74b8f0, 1.0);
  rim.position.set(3.5, 3.8, -3.5);
  const warmBounce = new T.PointLight(0xffcf78, 1.35, 9.5, 1.4);
  warmBounce.position.set(0, 3.1, 2.4);
  group.add(hemi, key, fill, rim, warmBounce);

  // Exact original 102 phyllotaxis ornament layout from original solstice.js lines 122-134
  const placed = [];
  for (let i = 0; i < 102; i++) {
    const h = 1 - Math.sqrt(1 - (i + 0.5) / 105);
    const a = i * 2.39996 + 0.18 * rand();
    const R = 1.84 * (1 - h) ** 0.91 * (0.94 + 0.08 * rand());
    const radius = 0.052 + 0.048 * rand();
    placed.push({
      x: R * sin(a),
      y: 0.37 + 4.93 * h,
      z: R * cos(a),
      r: radius,
      type: i % 3, // 0 = rich ruby red, 1 = radiant warm gold, 2 = frosted diamond silver
      phase: rand() * tau,
    });
  }

  const sphereGeo = new T.SphereGeometry(1, 12, 8);
  const capGeo = new T.CylinderGeometry(0.24, 0.28, 0.26, 7);

  const rubyMat = new T.MeshPhysicalMaterial({
    color: 0xc21932,
    metalness: 0.18,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMap,
    envMapIntensity: 1.25,
    emissive: new T.Color(0x5a0612),
    emissiveIntensity: 0.52,
  });
  const goldMat = new T.MeshPhysicalMaterial({
    color: 0xf7be48,
    metalness: 0.92,
    roughness: 0.20,
    clearcoat: 0.6,
    clearcoatRoughness: 0.14,
    envMap,
    envMapIntensity: 1.35,
    emissive: new T.Color(0x4a2a04),
    emissiveIntensity: 0.34,
  });
  const silverMat = new T.MeshPhysicalMaterial({
    color: 0xcce8ff,
    metalness: 0.86,
    roughness: 0.22,
    clearcoat: 0.7,
    clearcoatRoughness: 0.14,
    envMap,
    envMapIntensity: 1.3,
    emissive: new T.Color(0x14324e),
    emissiveIntensity: 0.30,
  });
  const capMat = new T.MeshStandardMaterial({
    color: 0xe6be6a,
    metalness: 0.9,
    roughness: 0.26,
    envMap,
  });

  const groupsByType = [
    placed.filter((p) => p.type === 0),
    placed.filter((p) => p.type === 1),
    placed.filter((p) => p.type === 2),
  ];
  const meshes = [
    new T.InstancedMesh(sphereGeo, rubyMat, groupsByType[0].length),
    new T.InstancedMesh(sphereGeo, goldMat, groupsByType[1].length),
    new T.InstancedMesh(sphereGeo, silverMat, groupsByType[2].length),
  ];
  const caps = new T.InstancedMesh(capGeo, capMat, placed.length);

  const dummy = new T.Object3D();
  const cTmp = new T.Color();
  const baseHex = [0xc21932, 0xf7be48, 0xcce8ff];

  let capIdx = 0;
  groupsByType.forEach((list, typeIdx) => {
    const im = meshes[typeIdx];
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.phase, 0);
      dummy.scale.setScalar(p.r);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      const shade = 0.90 + 0.16 * (0.5 + 0.5 * sin(p.phase * 3));
      im.setColorAt(i, cTmp.setHex(baseHex[typeIdx]).multiplyScalar(shade));

      dummy.position.set(p.x, p.y + p.r * 0.96, p.z);
      dummy.scale.setScalar(p.r);
      dummy.updateMatrix();
      caps.setMatrixAt(capIdx++, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.renderOrder = 6;
    group.add(im);
  });
  caps.instanceMatrix.needsUpdate = true;
  caps.renderOrder = 6;
  group.add(caps);

  return (t, visibility, responseStrength) => {
    const show = visibility * T.MathUtils.smoothstep(t, 5.2, 7.6);
    group.visible = show > 0.01;
    if (!group.visible) return;
    group.scale.setScalar(0.86 + 0.14 * show);
    goldMat.emissiveIntensity = 0.34 + 0.24 * responseStrength;
    rubyMat.emissiveIntensity = 0.52 + 0.20 * responseStrength;
    warmBounce.intensity = 1.35 + 0.65 * responseStrength;
  };
}

// Astronomical photography 3-tier starfield:
// - 85% ultra-fine distant stars (steady), 13% mid stars (4-12s gentle 5%-15% twinkle),
//   2% special accent stars (5-11s gentle 10%-18% twinkle with fine subtle diffraction)
// - Almost imperceptible sidereal drift (distinct from falling snow & orbiting stardust)
// - Soft screen-space text-zone attenuation so typography sits against clean dark night sky
function buildStarfield(scene) {
  let seed = 918273;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const COUNT = 1480;
  const pos = new Float32Array(COUNT * 3);
  const spec = new Float32Array(COUNT * 4);
  const twinkle = new Float32Array(COUNT * 2); // (angularFreq, amplitude)

  for (let i = 0; i < COUNT; i++) {
    const u = rand(),
      v = rand(),
      theta = u * tau,
      phi = Math.acos(0.06 + 0.94 * v),
      R = 38 + rand() * 24;
    pos[i * 3] = R * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = Math.max(-0.4, R * Math.cos(phi) - 1.5);
    pos[i * 3 + 2] = R * Math.sin(phi) * Math.sin(theta);

    const p = rand();
    let tier = 0,
      bright = 0.11 + 0.16 * rand(),
      size = 1.0 + 0.55 * rand(),
      period = 10.0 + rand() * 10.0,
      amp = 0.03 + 0.03 * rand();
    if (p > 0.98) {
      // 2% slightly brighter special stars (gentle 10%-18% twinkle, 5-11s period)
      tier = 2;
      bright = 0.62 + 0.30 * rand();
      size = 2.6 + 1.15 * rand();
      period = 5.0 + rand() * 6.0;
      amp = 0.10 + 0.08 * rand();
    } else if (p > 0.85) {
      // 13% medium stars (gentle 5%-15% twinkle, 4-12s period)
      tier = 1;
      bright = 0.28 + 0.22 * rand();
      size = 1.45 + 0.75 * rand();
      period = 4.0 + rand() * 8.0;
      amp = 0.05 + 0.10 * rand();
    }
    spec.set([tier, bright, rand() * tau, size], i * 4);
    twinkle.set([tau / period, amp], i * 2);
  }

  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("aSpec", new T.BufferAttribute(spec, 4));
  g.setAttribute("aTwinkle", new T.BufferAttribute(twinkle, 2));

  const uniforms = {
    uClock: { value: 0 },
    uDpr: { value: 1 },
    uTextDarken: { value: 0 },
    uSlim: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec4 aSpec;
      attribute vec2 aTwinkle;
      uniform float uClock, uDpr, uTextDarken, uSlim;
      varying float vAlpha, vTier;
      varying vec3 vColor;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vec4 clip=projectionMatrix*mv;
        gl_Position=clip;
        vTier=aSpec.x;
        // Independent gentle 4-12s twinkle (5%-18% amplitude — calm astronomical sky, never blinking!)
        float wave=sin(uClock*aTwinkle.x + aSpec.z);
        float tw=1.0 - aTwinkle.y*(0.5 - 0.5*wave);

        // Soft screen-space text-zone sanctuary attenuation (desktop right 52%-95% / mobile bottom)
        vec2 ndc=clip.xy/max(0.0001, clip.w);
        vec2 suv=ndc*0.5+0.5;
        float quiet=uSlim > 0.5
          ? smoothstep(0.14, 0.48, suv.y)
          : 1.0 - 0.78*smoothstep(0.46, 0.72, suv.x)*smoothstep(0.14, 0.34, suv.y)*smoothstep(0.92, 0.72, suv.y);
        float textMask=mix(1.0, quiet, uTextDarken);

        vAlpha=aSpec.y*tw*smoothstep(-0.2, 4.2, position.y)*textMask;
        // Subtle natural blackbody star tints (cool blue-white, neutral white, soft pale gold)
        float tint=fract(aSpec.z*13.7);
        vColor=mix(vec3(0.74,0.85,0.98), vec3(0.98,0.93,0.84), tint);
        gl_PointSize=clamp(aSpec.w*uDpr*(vTier>1.5 ? (1.04+0.08*wave) : 1.0), 1., 8.5);
        if(vAlpha < 0.006) gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying float vAlpha, vTier;
      varying vec3 vColor;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        if(d>1.) discard;
        float core=exp(-10.5*d);
        float shape=core;
        if(vTier>1.5){
          vec2 a=abs(p);
          float rays=exp(-30.*a.y-3.8*a.x)+exp(-30.*a.x-3.8*a.y);
          shape=core+0.20*rays*(1.-smoothstep(0.55,1.,d));
        }
        gl_FragColor=vec4(vColor*vAlpha*shape, 1.);
      }`,
  });
  const stars = new T.Points(g, mat);
  stars.frustumCulled = false;
  stars.renderOrder = -80;
  scene.add(stars);
  return (clock, renderDpr = 1, textDarken = 0, isSlim = false) => {
    stars.rotation.y = clock * 0.00055; // Nearly imperceptible slow sidereal drift
    uniforms.uClock.value = clock;
    uniforms.uDpr.value = renderDpr;
    uniforms.uTextDarken.value = textDarken;
    uniforms.uSlim.value = isSlim ? 1 : 0;
  };
}

// RESTORED ORIGINAL LUSH FAIRY-TALE CHRISTMAS TREE (~256k original particles!)
// WITH EXACT PRESERVATION OF CURRENT OPENING CONVERGENCE (0..4.5s)!
// - First ~56k particles (detailFlag = 0) execute the exact current opening convergence (0..6.8s)
// - Remaining ~200k lush original bough, lace, inner emerald core, golden tip & spiral garland particles
//   (detailFlag = 1) remain completely culled during 0..4.3s (zero visual change & zero GPU cost at opening!),
//   then blossom smoothly outward from within the tree core between t=4.4..7.8s into the full, fluffy,
//   sparkling original fairy-tale Christmas tree!
// - Single-pass GPU shader (NO duplicate canopy draw call!) + stratified tail ordering for clean setDrawRange!
function frost(parent) {
  let seed = 17734;
  const r = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const xyz = [],
    params = [],
    orbit = [],
    detailArr = [];

  function dot(x, y, z, brightness, size, kind, isDetail = 0) {
    xyz.push(x, y, z);
    params.push(r(), brightness, size, kind);
    const a = r() * tau,
      q = r(),
      R = 2.07 + 0.24 * (q - 0.5) + 0.05 * r() + 0.24 * sin(3 * a + q * 2);
    orbit.push(
      R * sin(a),
      2.6 + 0.54 * sin(2 * a + q) + 0.34 * (r() - 0.5) + 0.12 * cos(5 * a),
      R * cos(a),
    );
    detailArr.push(isDetail);
  }

  // 1. Priority Layer: Restored exact original 4,900 golden spiral garland lights (ALWAYS 100% rendered!)
  // First 2,200 participate in opening (detailFlag=0), remaining 2,700 blossom smoothly during 4.4..7.4s
  for (let i = 0; i < 4900; i++) {
    const v = r(),
      a = tau * (5.4 * v + 0.12),
      R = 2.025 * (1 - v) ** 0.91 + 0.044;
    dot(
      R * sin(a) + 0.04 * (r() - 0.5),
      0.21 + 5.05 * v + 0.047 * (r() - 0.5),
      R * cos(a),
      0.42 + r(),
      i % 11 ? 0.019 : 0.059,
      9,
      i < 2200 ? 0 : 1,
    );
  }

  // 2. Priority Layer: Restored exact original 30-tier boughs (19 lateral sprays x 14 needles + golden sparkles + star tips)
  // Stratified: ~1 in 3 needles participates in the exact current opening convergence (detailFlag=0),
  // remaining 2/3 blossom softly from within the tree core as assembly completes (detailFlag=1)!
  let boughCounter = 0;
  for (let j = 0; j < 30; j++) {
    const h = (j + 0.3) / 30,
      span = 1.94 * (1 - h) ** 0.93;
    const n = Math.round(8 + 16 * (1 - h));
    for (let b = 0; b < n; b++) {
      const a = (tau * (b + 0.55 * r())) / n + j * 2.4,
        L = span * (0.78 + 0.26 * r()),
        base = 0.09 + 5.15 * h + (0.18 * r() - 0.09) * (1 - h);
      const bend = (r() - 0.5) * 0.66,
        up = 0.1 + 0.21 * r(),
        glow = 0.42 + 0.65 * r();
      for (let k = 0; k < 19; k++) {
        const u = 0.14 + (0.86 * k) / 19,
          side = k % 2 ? 1 : -1;
        const width =
          (0.07 + 0.22 * (1 - u)) * Math.sqrt(L) * (0.6 + 0.54 * r());
        for (let m = 0; m < 14; m++) {
          const v = m / 14,
            radius = L * u + v * width * 0.63,
            th = a + bend * (1 - u);
          const dx = side * v * width,
            dy = L * (0.39 * (1 - u) ** 2 + up * u ** 5) + width * v * 0.72;
          const px = radius * sin(th) + dx * cos(th),
            pz = radius * cos(th) - dx * sin(th),
            py = base + dy;
          const sp = r(),
            light = glow * (0.14 + u * u * 0.86) * (0.28 + 0.87 * v);
          const isDetail = boughCounter++ % 3 === 0 ? 0 : 1;
          dot(
            px + 0.035 * (r() - 0.5),
            py + 0.045 * (r() - 0.5),
            pz + 0.036 * (r() - 0.5),
            light,
            0.012 + 0.019 * r(),
            sp < 0.23 ? 1 : 0,
            isDetail,
          );
          if (m === 13 && k > 8 && r() < 0.11)
            dot(px, py, pz, 1.1 + 2 * r(), 0.027 + 0.035 * r(), 2, isDetail);
        }
      }
      if (r() < 0.38)
        dot(
          L * sin(a),
          base + L * up,
          L * cos(a),
          2.5 + r() * 2,
          0.061 + 0.066 * r(),
          3,
          0,
        );
    }
  }

  // 3. Restored exact original 12-tier fluffy feathered outer lace (~34.8k points)
  lace(dot, r, 1);

  // 4. Restored exact original 9,000 floating emerald-stardust outer aura points
  for (let j = 0; j < 9000; j++) {
    const a = tau * r(),
      y = r() * 5.35,
      radius = (1 - y / 5.35) * 1.94 + 0.04 + 0.74 * r() ** 3;
    dot(
      radius * sin(a),
      y,
      radius * cos(a),
      0.23 + 0.8 * r(),
      0.012 + 0.019 * r(),
      r() < 0.33 ? 1 : 0,
      j < 2800 ? 0 : 1,
    );
  }

  // 5. Restored exact original 89,000 luminous inner emerald pine core (placed in tail for clean Med/Low setDrawRange)
  for (let i = 0; i < 89000; i++) {
    const h = 1 - Math.pow(r(), 0.51),
      a = tau * r(),
      y = 0.12 + 5.18 * h;
    const whorl = Math.sin(y * 19 + 1.3 * sin(5 * a + y) + 0.5 * cos(a * 13));
    const R =
      1.89 *
      (1 - h) ** 0.91 *
      (0.92 + 0.064 * whorl) *
      Math.sqrt(0.12 + 0.88 * r());
    dot(
      R * sin(a),
      y,
      R * cos(a),
      (0.07 + 0.34 * r() ** 2) * (0.8 + 0.22 * whorl),
      0.011 + 0.011 * r(),
      5,
      i < 10000 ? 0 : 1,
    );
  }

  const TOTAL = xyz.length / 3;
  // Partition vertices into 3 contiguous ranges without altering RNG sequence:
  // [0 .. coreCount): all opening convergence particles (aDetail === 0, ~56k) -> ONLY these are drawn during t < 4.25s!
  // [coreCount .. tailStart): restored lush exterior detail (garland, boughs, lace, outer mist)
  // [tailStart .. TOTAL): restored inner emerald core filler (kind === 5, trimmed first on Med/Low tiers)
  const segCore = [],
    segDetailExt = [],
    segDetailCore = [];
  for (let i = 0; i < TOTAL; i++) {
    if (detailArr[i] === 0) segCore.push(i);
    else if (params[i * 4 + 3] === 5) segDetailCore.push(i);
    else segDetailExt.push(i);
  }
  const coreCount = segCore.length;
  const order = segCore.concat(segDetailExt, segDetailCore);
  const posBuf = new Float32Array(TOTAL * 3);
  const specBuf = new Float32Array(TOTAL * 4);
  const orbitBuf = new Float32Array(TOTAL * 3);
  const detailBuf = new Float32Array(TOTAL);
  for (let dst = 0; dst < TOTAL; dst++) {
    const src = order[dst];
    posBuf[dst * 3] = xyz[src * 3];
    posBuf[dst * 3 + 1] = xyz[src * 3 + 1];
    posBuf[dst * 3 + 2] = xyz[src * 3 + 2];
    specBuf[dst * 4] = params[src * 4];
    specBuf[dst * 4 + 1] = params[src * 4 + 1];
    specBuf[dst * 4 + 2] = params[src * 4 + 2];
    specBuf[dst * 4 + 3] = params[src * 4 + 3];
    orbitBuf[dst * 3] = orbit[src * 3];
    orbitBuf[dst * 3 + 1] = orbit[src * 3 + 1];
    orbitBuf[dst * 3 + 2] = orbit[src * 3 + 2];
    detailBuf[dst] = detailArr[src];
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(posBuf, 3));
  g.setAttribute("spec", new T.BufferAttribute(specBuf, 4));
  g.setAttribute("orbit", new T.BufferAttribute(orbitBuf, 3));
  g.setAttribute("aDetail", new T.BufferAttribute(detailBuf, 1));

  const uniforms = {
    clock: { value: 0 },
    storyTime: { value: 0 },
    focus: { value: 0 },
    spread: { value: 0 },
    exposure: { value: 1 },
    res: { value: 900 },
    treeGain: { value: LIGHTING.treeBrightness },
    garlandGain: { value: LIGHTING.garlandBrightness },
    responseY: { value: -10 },
    responseStrength: { value: 0 },
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec4 spec;
      attribute vec3 orbit;
      attribute float aDetail;
      uniform float clock, storyTime, focus, spread, res, exposure;
      uniform float treeGain, garlandGain, responseY, responseStrength;
      varying vec3 colorV;
      varying float flare, kind;
      void main(){
        float s=spec.x;
        float t=storyTime;

        // Preserve exact current opening convergence (0..4.3s): detail particles stay culled until convergence nears completion!
        float detailReveal=1.0;
        if(aDetail > 0.5){
          if(t < 4.25){
            gl_Position=vec4(2.,2.,2.,1.);
            colorV=vec3(0.);
            flare=0.;
            kind=0.;
            return;
          }
          // Emerge organically from inside the tree core as convergence completes (4.3..7.8s)
          detailReveal=smoothstep(4.3+s*1.55, 6.2+s*1.55, t);
          if(detailReveal < 0.004){
            gl_Position=vec4(2.,2.,2.,1.);
            colorV=vec3(0.);
            flare=0.;
            kind=0.;
            return;
          }
        }

        float k=smoothstep(.0,.78,spread-.22*s);
        vec3 basePos=aDetail > 0.5
          ? mix(position*vec3(0.72, 0.97, 0.72), position, detailReveal)
          : position;
        vec3 p=mix(basePos, orbit, k);
        float a=k*(s*1.1+clock*.32)+sin(k*3.14159)*(2.6*s+position.y*.46);
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        p+=sin(k*3.14159)*vec3(sin(s*975.),cos(s*563.),sin(s*813.))*pow(s,3.)*1.85;

        // Restored rich celebratory scatter during 10.0..15.8s while keeping a lush anchored tree in ONE single draw call!
        float dt=t-10.0-.065*s;
        float fly=(1.-pow(1.-clamp(dt/(.32+.55*s),0.,1.),3.))*(1.-smoothstep(13.4,15.75,t-.35*s));
        float stayOnTree=step(s, 0.56)*step(spec.w, 8.5);
        float released=fly*(1.-step(8.5,spec.w))*(1.-stayOnTree)*(1.-step(.947,s)*step(spec.w,5.));
        if(released>0.){
          float lon=orbit.x*23.+t*(.23+.24*s);
          float r=pow(fract(orbit.y*34.),.45);
          float h=fract(orbit.z*19.)*2.-1.;
          vec3 end=vec3(5.6*r*cos(lon),2.6+h*(3.35+.8*s),4.2*r*sin(lon));
          p=mix(p,end,released);
        }

        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float worldZ=(modelMatrix*vec4(p,1.)).z;
        float depth=smoothstep(-1.6,1.8,worldZ);
        float hNorm=clamp(position.y/5.4,0.,1.);

        // Smooth transition from opening convergence into full luminous original emerald & warm-gold tree
        float fullLush=smoothstep(4.2, 7.6, t);
        float garlandIgnite=smoothstep(5.4+hNorm*2.1, 7.0+hNorm*1.9, t);

        // Restored original dreamy internal sparkle & travelling luminous wave!
        float flash=pow(.5+.5*cos(clock*(1.1+floor(6.*s)*.42)+s*350.), 9.);
        float band=exp(-pow(abs(position.y-focus)*4.,2.));
        float respBand=responseStrength*exp(-pow((position.y-responseY)*1.2,2.));

        float base=(spec.w<1.5?.68:.56)*(.079+.921*smoothstep(0.,1.58,5.35-position.y));
        kind=spec.w;

        // Restored original luminous fairy-tale palette (smoothly blending from opening palette)
        vec3 c=mix(vec3(.024,.53,.275), vec3(.12,.86,.47), step(.5,spec.w));
        if(kind>1.5) c=mix(vec3(.97,.58,.20), vec3(1.,.95,.80), s);
        if(kind>3.5) c=mix(vec3(.045,.50,.28), vec3(.24,.84,.53), s);
        if(kind==5.) c=mix(vec3(.004,.34,.14), vec3(.016,.74,.31), s);
        if(kind==9.) c=mix(vec3(1.,.63,.21), vec3(1.,.88,.58), .22+.42*s+respBand*.45);
        if(kind<1.5) base*=.88+.23*sin(14.*position.y+1.7*sin(position.x*2.2+position.z));

        c=mix(c, vec3(.27,.59,.94), .13*(1.-depth));
        c=mix(c, vec3(1.,.91,.63), band*.17+respBand*(kind==9.?.32:.14));

        float ratio=res*spec.z/max(.18,-mv.z);
        flare=step(2.5,spec.w)*(1.-step(3.5,spec.w));
        // Keep opening gl_PointSize tightly capped for 60fps fly-through, expanding to rich crisp stars once formed!
        float maxPt=mix(26., 10.5, k);
        gl_PointSize=clamp(ratio*(1.+flash*.24+1.35*flare), 1., maxPt);

        float gain=(kind==9. ? garlandGain*mix(1.,garlandIgnite,1.-k) : treeGain);
        float respBoost=1.+respBand*(kind==9. ? ${LIGHTING.treeResponseBoost.toFixed(3)}*2.1 : 0.12);
        // Smoothly bridge brightness from opening (0.72) into full dreamy original radiance (1.0)
        float openBridge=mix(0.74, 1.0, fullLush);
        colorV=exposure*gain*openBridge*detailReveal*c*spec.y*base*(.12+depth*.88)*(.74+flash*1.65+band*.58)*respBoost*min(1.,ratio*ratio)*mix(1.,.24,k);

        if(kind==9.){
          colorV=mix(colorV, vec3(1.,.82,.55)*(.55+.87*depth)*spec.y*(.75+flash)*garlandGain, fly);
          gl_PointSize=min(maxPt, gl_PointSize*(1.+.28*fly));
        }else if(stayOnTree > 0.5){
          colorV*=mix(1., 1.05, fly);
        }else{
          colorV*=mix(1.,.035+.33*step(.962,s),fly);
          gl_PointSize*=1.-.36*fly;
        }
      }`,
    fragmentShader: `
      varying vec3 colorV;
      varying float flare, kind;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        if(d>1.) discard;
        float dotLight=exp(-4.7*d)+.11*exp(-1.9*d);
        float star=exp(-80.*d)+.045*exp(-7.*d)+.37*exp(-75.*min(abs(p.x),abs(p.y))-3.*sqrt(d));
        gl_FragColor=vec4(colorV*mix(dotLight,star,flare)*(1.-smoothstep(.75,1.,d)),1.);
      }`,
  });

  const tree = new T.Points(g, mat);
  tree.frustumCulled = false;
  parent.add(tree);
  const vp = new T.Vector4();
  tree.onBeforeRender = (renderer) =>
    (uniforms.res.value = renderer.getCurrentViewport(vp).w * 1.34);

  let lastDrawCount = -1;
  return (t, k, clock, responseY, responseStrength, treeRatio = 1) => {
    const drawCount =
      t < 4.25
        ? coreCount
        : Math.max(coreCount + 45000, Math.floor(TOTAL * treeRatio));
    if (drawCount !== lastDrawCount) {
      lastDrawCount = drawCount;
      g.setDrawRange(0, drawCount);
    }
    uniforms.clock.value = clock;
    uniforms.storyTime.value = t;
    uniforms.focus.value = ((clock + 2) % 8.8) * 0.88 - 1.1;
    uniforms.spread.value = k;
    uniforms.responseY.value = responseY;
    uniforms.responseStrength.value = responseStrength;
    const smooth = T.MathUtils.smoothstep;
    uniforms.exposure.value =
      1 - 0.30 * (smooth(t, 12.6, 14.8) - smooth(t, 18.8, 21.0));
  };
}

// Unified 6-layer Nordic polar-night sky, Milky Way, dynamic Aurora Borealis,
// distant snow mountains & pine shoreline, horizon lake mist, and occasional distant meteor.
function night(scene) {
  const noiseTex = createNoiseTexture(T);
  const uniforms = {
    uNoiseTex: { value: noiseTex },
    time: { value: 0 },
    storyTime: { value: 0 },
    fold: { value: 0 },
    textDarken: { value: 0 },
    slim: { value: 0 },
    treeScreenX: { value: 0.5 },
    auroraGain: { value: 0.45 },
    auroraSpread: { value: 0.0 },
    bgQuality: { value: 1.0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: auroraSkyShader,
  });
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  return (
    t,
    clock,
    k,
    close,
    isSlim,
    auroraGain = 1.0,
    auroraSpread = 0.0,
    bgQuality = 1.0,
  ) => {
    uniforms.time.value = clock;
    uniforms.storyTime.value = t;
    uniforms.fold.value = k;
    uniforms.textDarken.value = close;
    uniforms.slim.value = isSlim ? 1 : 0;
    uniforms.treeScreenX.value = isSlim ? 0.5 : 0.5 - 0.172 * close;
    uniforms.auroraGain.value = auroraGain;
    uniforms.auroraSpread.value = auroraSpread;
    uniforms.bgQuality.value = bgQuality;
  };
}

export function solstice(scene, camera, renderer) {
  scene.add(camera);
  const envMap = renderer ? createNightEnvMap(renderer) : null;
  const weave = comets(scene);
  const horizon = night(scene),
    starfield = buildStarfield(scene),
    shards = prisms(T, camera);
  const fir = new T.Group(),
    trim = new T.Group();
  scene.add(fir);
  fir.add(trim);
  // Zero heart logic (flourish.js completely removed)
  const trails = orbitLight(T, fir),
    tick = frost(fir),
    ornaments = buildOrnaments(trim, envMap),
    crown = diadem(T, trim),
    branches = new T.Group(),
    silk = filigree(T, branches),
    water = lake(T, scene);
  trim.add(branches);
  const ease = T.MathUtils.smoothstep;
  const star = wishFlight(T, scene),
    waterLight = shimmer(T, scene),
    inscription = starWriting();
  const tip = new T.Vector3();
  const origin = { x: 0, y: 0 };

  return (
    t,
    {
      yaw,
      pitch,
      zoom,
      greeting,
      idleTime = 0,
      snowDrop = null,
      tier = null,
      renderDpr = 1,
      renderHeight = 1080,
    },
  ) => {
    const clock = t + idleTime;
    const { u: k, dive, close } = flight(t);
    const slim = camera.aspect < 1.05;

    // Exact preserved opening rotation + gentle serene finale settling
    const slowPhase = Math.min(t, TIMELINE.duration);
    const decelFactor = 1 - 0.65 * ease(t, 22.0, TIMELINE.duration);
    const storyAngle = ((slowPhase * tau) / 68) * (0.65 + 0.35 * decelFactor);
    const tableauAngle = 0.24 * (1 - Math.exp(-idleTime / 28));
    const treeAngle = storyAngle + tableauAngle;

    // Subtle timeline-linked aurora emotional modulation (without changing master timeline!):
    // Stage 1 (0-3s): whisper-faint mysterious polar night (0.36)
    // Stage 2 (3-7s): slowly awakens as particles converge into tree (0.36 -> 0.88)
    // Stage 3 (7-10s): soft luminous swell when tree lights up (0.88 -> 1.08)
    // Stage 4 (10-15.8s): dims ~28% during gifts & fireworks to avoid visual conflict (1.08 -> 0.75)
    // Stage 5 (16-20s): recovers gracefully & slowly unfurls as wish star ascends (0.75 -> 1.04)
    // Stage 6 (20-30.5s): drapes gently behind left tree while right text zone quiets, with soft breath on Line 2
    const auroraWake = 0.36 + 0.52 * ease(t, 2.8, 7.0) + 0.20 * ease(t, 7.0, 9.6);
    const fireworkDim = 1.0 - 0.28 * (ease(t, 9.8, 11.4) - ease(t, 14.8, 17.5));
    const auroraSpread = ease(t, 16.0, 20.5) * (1.0 - 0.35 * ease(t, 22.0, 26.0));
    const line2Breath =
      ease(t, TIMELINE.treeResponseStart, TIMELINE.treeResponseStart + 0.55) *
      (1.0 - ease(t, TIMELINE.treeResponseEnd - 0.3, TIMELINE.duration)) *
      0.13;
    const auroraGain = auroraWake * fireworkDim * (1.0 + line2Breath);

    horizon(
      t,
      clock,
      k,
      close,
      slim,
      auroraGain,
      auroraSpread,
      tier?.bgQuality ?? 1.0,
    );
    starfield(clock, renderDpr, close, slim);
    shards(11.08 + t * 0.56, dive);

    // Exact preserved opening camera trajectory & framing curves
    let d, lookY, offsetX, offsetY;
    const calm = ease(t, 13.0, 15.6) - ease(t, 19.6, 22.6);
    const settle = ease(t, 16.0, 18.5);
    const effZoom = T.MathUtils.lerp(zoom, 1, settle * 0.85);

    if (slim) {
      const portraitBase = Math.max(
        11.2,
        Math.min(
          15.6,
          (6.4 / Math.max(0.42, camera.aspect)) * (0.94 + 0.08 * close),
        ),
      );
      d =
        (portraitBase - 0.1 * sin(2 * storyAngle) - 3.4 * dive + 1.15 * close) *
        (1 + 0.035 * calm) *
        effZoom;
      lookY = 2.66 - 0.12 * calm + 0.08 * close;
      offsetX = 0;
      offsetY = innerHeight * 0.145 * close;
    } else {
      const aspectPad = Math.max(1, (1.18 + 0.03 * k) / camera.aspect);
      const view =
        (7.28 - 0.1 * sin(2 * storyAngle) - 0.8 * k - 3.0 * dive + 0.64 * close) *
        aspectPad;
      d = view * 1.338 * (1 + 0.038 * calm) * effZoom;
      lookY = 2.6 - 0.14 * calm + 0.16 * close;
      offsetX = innerWidth * 0.172 * close;
      offsetY = 0;
    }

    const tilt = Math.min(
      1.38,
      0.046 +
        pitch * (1 - settle * 0.85) +
        0.065 * calm +
        0.028 * sin(storyAngle) +
        0.94 * k,
    );
    camera.position.set(0, lookY + d * sin(tilt), d * cos(tilt));
    camera.lookAt(0, lookY, 0);
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      offsetX,
      offsetY,
      innerWidth,
      innerHeight,
    );

    const arrivalPulse =
      ease(t, 19.55, 19.95) * (1 - ease(t, 20.05, 20.95)) * 0.78;
    const respU = T.MathUtils.clamp(
      (t - TIMELINE.treeResponseStart) / 1.1,
      0,
      1,
    );
    const respWaveEnv =
      ease(t, TIMELINE.treeResponseStart, TIMELINE.treeResponseStart + 0.28) *
      (1 - ease(t, TIMELINE.treeResponseStart + 0.95, TIMELINE.treeResponseEnd));
    const responseY = -0.2 + respU * 5.8;
    const line2StarPulse =
      ease(t, 29.75, 30.15) *
      (1 - ease(t, 30.2, 30.5)) *
      (t < TIMELINE.duration ? 1 : Math.max(0, 1 - idleTime / 0.8));
    const starRespPulse = Math.max(arrivalPulse, line2StarPulse);
    const waterRespGlow = Math.max(respWaveEnv * 0.65, line2StarPulse * 0.5);

    fir.rotation.y = treeAngle + yaw;
    tick(t, k, clock, responseY, respWaveEnv, tier?.treeRatio ?? 1);
    weave(
      t,
      camera.aspect,
      tier?.giftRatio ?? 1,
      tier?.cometRatio ?? 1,
      renderHeight,
    );
    trails(11.08 + t * 0.56, ease(k, 0.25, 0.91));

    const fold = ease(k, 0, 0.53);
    trim.position.y = 2.6 * fold;
    trim.scale.setScalar(1 - fold);
    trim.visible = fold < 0.999;

    const branchLight =
      t < 10.05
        ? ease(t, 4.4, 7.6)
        : 0.78 + 0.22 * ease(t, 13.4, 15.8);
    ornaments(
      t,
      branchLight * (1 - fold),
      Math.max(respWaveEnv, starRespPulse),
    );
    crown(t, clock, starRespPulse);
    const filRatio = tier?.filigreeRatio ?? 1;
    branches.visible = branchLight > 0.005 && filRatio > 0.01;
    if (branches.visible) {
      silk(t, branchLight, clock, responseY, respWaveEnv, filRatio);
    }
    water(t, k, clock, waterRespGlow, snowDrop, auroraGain);
    waterLight(t);
    star.tick(t);

    camera.updateMatrixWorld();
    tip.set(0, 5.45, 0).project(camera);
    origin.x = (tip.x + 1) * 0.5 * innerWidth;
    origin.y = (1 - tip.y) * 0.5 * innerHeight;
    const textState = inscription(t, origin, slim, greeting);

    return {
      slim,
      close,
      treeAssembled: (1 - k) * branchLight,
      wishPos: star.worldPos(t),
      textState,
      responseGlow: Math.max(respWaveEnv, starRespPulse),
    };
  };
}
