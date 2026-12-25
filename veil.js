// Unified 6-layer Nordic polar-night background shader: "A Silent Christmas Under the Aurora"
// Layers merged into ONE fast GPU fullscreen pass via a single precomputed seamless 256x256 RGBA noise texture:
// 1. Deep cinematic polar-night sky gradient (#01040C -> #03091A -> #07152B -> #10263D -> #12343E -> #203B50)
// 2. Whisper-faint irregular Milky Way stardust band (3%-7% opacity) + occasional distant meteor (~every 20s)
// 3. Restrained photography-grade dynamic Northern Lights curtains (#17505C / #267565 / #30627A / #65AFA0 / #555C88)
// 4. Barely-visible distant snow mountains & misty pine shoreline silhouette (flattening away behind tree & text zone)
// 5. Low-lying drifting cold-blue horizon lake mist (3%-8% opacity)
// Strictly respects right-side (desktop) & bottom (mobile) reading sanctuary with wide feathered masking.

export function createNoiseTexture(T) {
  const N = 256;
  const data = new Uint8Array(N * N * 4);

  function hash2(ix, iy, p, seed) {
    const x = ((ix % p) + p) % p;
    const y = ((iy % p) + p) % p;
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function tileNoise(u, v, period, seed) {
    const x = u * period;
    const y = v * period;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, period, seed);
    const b = hash2(ix + 1, iy, period, seed);
    const c = hash2(ix, iy + 1, period, seed);
    const d = hash2(ix + 1, iy + 1, period, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  function fbmTile(u, v, basePeriod, seed) {
    return (
      0.56 * tileNoise(u, v, basePeriod, seed) +
      0.29 * tileNoise(u, v, basePeriod * 2, seed + 17) +
      0.15 * tileNoise(u, v, basePeriod * 4, seed + 53)
    );
  }

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const idx = (y * N + x) * 4;
      // R: smooth low-frequency FBM (sky air drift, aurora curtain curve, horizon mist)
      const r = fbmTile(u, v, 4, 11);
      // G: medium-frequency organic FBM (aurora silk folds, Milky Way clouds, mountains)
      const g = fbmTile(u, v, 8, 37);
      // B: fine vertically-anisotropic striations (aurora vertical light filaments & pine crown detail)
      const b =
        0.55 * tileNoise(u, v, 24, 73) +
        0.30 * tileNoise(u, v, 48, 109) +
        0.15 * tileNoise(u, v, 12, 149);
      // A: wispy cloud / dust-rift structure (Milky Way dark lanes & secondary silk veil)
      const w = fbmTile(u, v, 6, 193);
      const a = 1.0 - Math.abs(w * 2.0 - 1.0);

      data[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
    }
  }

  const tex = new T.DataTexture(data, N, N, T.RGBAFormat);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const auroraSkyShader = `
uniform sampler2D uNoiseTex;
uniform float time, storyTime, fold, textDarken, slim, treeScreenX;
uniform float auroraGain, auroraSpread, bgQuality;
varying vec2 v;

// Lightweight hash strictly for 8-bit micro-dithering & meteor cycle seed
float skyHash(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Single occasional distant meteor (~every 20.5s, 0.9-1.35s duration, strictly outside text zone)
vec3 distantMeteor(vec2 uv, float clk, float isSlim, float quietMask){
  float period = 20.5;
  float idx = floor((clk + 6.5) / period);
  float localT = mod(clk + 6.5, period);
  float delay = 2.5 + skyHash(vec2(idx, 1.37)) * 7.0;
  float dur = 0.95 + skyHash(vec2(idx, 4.91)) * 0.42;
  float age = localT - delay;
  if(age < 0.0 || age > dur) return vec3(0.0);

  float u = age / dur;
  float env = smoothstep(0.0, 0.16, u) * (1.0 - smoothstep(0.55, 1.0, u));

  // Keep origins in upper-left to upper-mid sky so meteors NEVER cross right-side greeting text
  float ox = isSlim > 0.5
    ? mix(0.22, 0.84, skyHash(vec2(idx, 7.13)))
    : mix(0.16, 0.49, skyHash(vec2(idx, 7.13)));
  float oy = mix(0.76, 0.93, skyHash(vec2(idx, 11.7)));
  float dx = -(0.14 + 0.08 * skyHash(vec2(idx, 15.2)));
  float dy = -(0.075 + 0.045 * skyHash(vec2(idx, 19.4)));

  vec2 origin = vec2(ox, oy);
  vec2 dir = vec2(dx, dy);
  vec2 head = origin + dir * u;
  vec2 rel = uv - head;
  vec2 d = normalize(dir);

  // Aspect-correct perpendicular distance for crisp hairline trail
  vec2 relCorr = vec2(rel.x * (isSlim > 0.5 ? 0.55 : 1.75), rel.y);
  vec2 dCorr = normalize(vec2(d.x * (isSlim > 0.5 ? 0.55 : 1.75), d.y));
  float along = dot(relCorr, -dCorr);
  float perp = abs(dot(relCorr, vec2(-dCorr.y, dCorr.x)));

  float tailLen = 0.075 * (0.45 + 0.55 * (1.0 - u));
  float inTail = smoothstep(tailLen, 0.0, along) * step(0.0, along);
  float tailMask = exp(-perp * perp * 280000.0) * pow(inTail, 1.45);
  float headMask = exp(-dot(relCorr, relCorr) * 160000.0);

  // Fine warm-white head + dissolving pale ice-blue tail (no bright flash!)
  vec3 col = vec3(0.96, 0.90, 0.80) * headMask * 0.52
           + vec3(0.46, 0.68, 0.88) * tailMask * 0.34;
  return col * env * quietMask;
}

void main(){
  vec2 uv = v;
  float isSlim = slim;
  float horizonY = isSlim > 0.5 ? 0.355 : 0.235;
  // Fade horizon landscape/mist out during the overhead opening dive (fold -> 1) so opening stays untouched
  float horizonVis = 1.0 - smoothstep(0.06, 0.56, fold);

  // =========================================================================
  // SOFT TEXT-ZONE PROTECTION SANCTUARY (Desktop right 52%-95% / Mobile lower)
  // Wide feathered transition: zero hard edges, zero dark boxes!
  // =========================================================================
  float desktopTextQuiet = 1.0 - 0.84 * smoothstep(0.42, 0.72, uv.x) * smoothstep(0.10, 0.32, uv.y) * smoothstep(0.96, 0.72, uv.y);
  float mobileTextQuiet = smoothstep(0.14, 0.47, uv.y);
  float textQuiet = mix(1.0, isSlim > 0.5 ? mobileTextQuiet : desktopTextQuiet, textDarken);
  // Subtle permanent calm bias on right side of final reading area so aurora naturally leans behind left tree
  float naturalRightCalm = isSlim > 0.5
    ? smoothstep(0.18, 0.44, uv.y)
    : (1.0 - 0.32 * smoothstep(0.54, 0.92, uv.x));

  // =========================================================================
  // LAYER 1: DEEP CINEMATIC NORDIC POLAR-NIGHT SKY GRADIENT
  // Palette (linear):
  //   #01040C (zenith)   -> (0.0003, 0.0010, 0.0040)
  //   #03091A (midnight) -> (0.0009, 0.0033, 0.0115)
  //   #07152B (polar)    -> (0.0025, 0.0095, 0.0255)
  //   #10263D (glacier)  -> (0.0058, 0.0215, 0.0495)
  //   #12343E (teal-blu) -> (0.0068, 0.0365, 0.0525)
  //   #203B50 (mist-blu) -> (0.0155, 0.0455, 0.0825)
  // =========================================================================
  float skyDrift = time * 0.0032;
  vec4 airN = texture2D(uNoiseTex, uv * vec2(0.85, 0.65) + vec2(skyDrift, -skyDrift * 0.35));
  float irregularY = clamp((uv.y - horizonY) / max(0.01, 1.0 - horizonY) + (airN.r - 0.5) * 0.09, 0.0, 1.0);

  vec3 cZenith   = vec3(0.0003, 0.0010, 0.0040);
  vec3 cMidnight = vec3(0.0009, 0.0033, 0.0115);
  vec3 cPolar    = vec3(0.0025, 0.0095, 0.0255);
  vec3 cGlacier  = vec3(0.0058, 0.0215, 0.0495);
  vec3 cTealBlue = vec3(0.0068, 0.0365, 0.0525);
  vec3 cMistBlue = vec3(0.0155, 0.0455, 0.0825);

  vec3 sky = mix(cGlacier, cPolar, smoothstep(0.0, 0.34, irregularY));
  sky = mix(sky, cMidnight, smoothstep(0.28, 0.68, irregularY));
  sky = mix(sky, cZenith, smoothstep(0.62, 1.0, irregularY));

  // Subtle organic glacier-teal air glow hugging the distant horizon
  float horizGlow = exp(-pow((uv.y - horizonY - 0.035) * 6.2, 2.0)) * horizonVis;
  sky += mix(cTealBlue, cMistBlue, airN.g) * horizGlow * 0.42 * (0.55 + 0.45 * textQuiet);

  // Subtle high-altitude slow night air veil (barely perceptible living depth)
  float cloudWisp = smoothstep(0.42, 0.86, airN.r * 0.6 + airN.a * 0.4);
  sky += cPolar * cloudWisp * 0.28 * smoothstep(horizonY, 0.85, uv.y) * textQuiet;

  // Below horizon: deep calm winter lake night water base
  float belowHorizon = 1.0 - smoothstep(horizonY - 0.015, horizonY + 0.012, uv.y);
  vec3 waterBase = mix(vec3(0.0006, 0.0020, 0.0068), vec3(0.0028, 0.0090, 0.0210), smoothstep(0.0, horizonY, uv.y));
  // Faint inverted sky/aurora ambient tone on far dark water surface
  float waterWaveN = texture2D(uNoiseTex, vec2(uv.x * 2.4 + time * 0.007, uv.y * 14.0 - time * 0.018)).g;
  waterBase += cTealBlue * (0.14 + 0.12 * waterWaveN) * smoothstep(0.02, horizonY, uv.y) * auroraGain * horizonVis * textQuiet;
  vec3 col = mix(sky, waterBase, belowHorizon * horizonVis);

  // Soft spatial separation halo behind the Christmas tree (moves smoothly left with treeScreenX)
  vec2 treeDelta = vec2((uv.x - treeScreenX) * (isSlim > 0.5 ? 1.15 : 1.55), (uv.y - (isSlim > 0.5 ? 0.62 : 0.47)) * 1.05);
  col += vec3(0.0038, 0.0145, 0.0365) * exp(-dot(treeDelta, treeDelta) * 4.4) * (0.72 + 0.28 * horizonVis);

  // =========================================================================
  // LAYER 2: WHISPER-FAINT MILKY WAY STARDUST BAND (3%-7% opacity)
  // Diagonal upper-left -> upper-center, irregular dust rifts, away from right text
  // =========================================================================
  float aboveLake = smoothstep(horizonY + 0.01, horizonY + 0.14, uv.y);
  float mwCoord = (uv.y - 0.90) * 1.12 + (uv.x - 0.18) * 0.56;
  float mwBand = exp(-mwCoord * mwCoord * 22.0) * smoothstep(0.84, 0.18, uv.x) * smoothstep(0.32, 0.70, uv.y);
  if(mwBand > 0.002){
    vec2 mwUv = vec2(uv.x * 1.65 + uv.y * 0.85, uv.y * 2.1 - uv.x * 0.95);
    vec4 mwN1 = texture2D(uNoiseTex, mwUv * 0.65 + vec2(time * 0.0005, 0.0));
    vec4 mwN2 = texture2D(uNoiseTex, mwUv * 1.45 + vec2(0.31, 0.17));
    // Dark galactic dust rift carving through pale star-cloud core
    float dustRift = smoothstep(0.24, 0.70, mwN1.a * 0.65 + mwN2.r * 0.35);
    float dustGlow = smoothstep(0.32, 0.86, mwN1.g * 0.6 + mwN2.b * 0.4) * dustRift;
    vec3 mwCol = mix(vec3(0.014, 0.028, 0.052), vec3(0.032, 0.050, 0.076), mwN2.g);
    col += mwCol * mwBand * dustGlow * 0.34 * aboveLake * textQuiet;
  }

  // =========================================================================
  // LAYER 3: RESTRAINED PHOTOGRAPHY-GRADE DYNAMIC NORDIC AURORA BOREALIS
  // Upper 15%-55% sky (uv.y ~ 0.46..0.90), gracefully arching behind & left of tree,
  // dissolving naturally before entering the right-side greeting text zone.
  // Two non-repeating silk curtains driven by slow incommensurate wind drift.
  // =========================================================================
  float auroraZone = smoothstep(horizonY + 0.12, horizonY + 0.30, uv.y) * smoothstep(0.99, 0.78, uv.y);
  if(auroraZone > 0.002 && auroraGain > 0.01){
    // Horizontal framing: naturally strongest upper-left & behind tree, tapering smoothly rightward
    float horizFrame = isSlim > 0.5
      ? smoothstep(-0.02, 0.14, uv.x) * smoothstep(1.02, 0.84, uv.x)
      : smoothstep(-0.04, 0.10, uv.x) * (1.0 - 0.76 * smoothstep(0.46, 0.82, uv.x));
    float auroraMask = auroraZone * horizFrame * naturalRightCalm * textQuiet;

    // Slow incommensurate drift periods (~32s and ~44s evolution -> zero visible loop over 60s+!)
    float tA = time * 0.0052;
    float tB = time * 0.0034;
    float spread = 0.94 + 0.24 * auroraSpread;

    // --- Primary Silk Curtain (graceful S-arc sweeping upper-left sky -> behind upper tree) ---
    float warp1 = texture2D(uNoiseTex, vec2(uv.x * 0.58 + tA * 0.72, 0.22 + tB * 0.45)).r;
    float warp1b = texture2D(uNoiseTex, vec2(uv.x * 1.25 - tB * 0.60, 0.64 + tA * 0.30)).g;
    float arch1 = 0.055 * sin(uv.x * 4.4 - 0.6 + tB * 3.5);
    float baseLine1 = (isSlim > 0.5 ? 0.66 : 0.585)
      + arch1
      + 0.065 * (uv.x - 0.28)
      + (warp1 - 0.5) * 0.14 * spread
      + (warp1b - 0.5) * 0.06;
    float dy1 = uv.y - baseLine1;
    // Real photography aurora profile: defined-yet-soft luminous bottom ribbon rising into feathery vertical rays
    float bottomCrest1 = exp(-pow((dy1 - 0.018) * 20.0, 2.0)) * 0.45;
    float env1 = smoothstep(-0.036, 0.016, dy1) * (exp(-max(0.0, dy1) * (4.8 / spread)) + bottomCrest1);
    // Fine vertical silk light filaments drifting gently sideways
    float rays1 = texture2D(uNoiseTex, vec2(uv.x * 3.2 + warp1 * 0.48 + tA * 1.40, uv.y * 0.30 - tB * 0.55)).b;
    float rays1b = texture2D(uNoiseTex, vec2(uv.x * 6.0 - warp1b * 0.35 - tB * 1.15, uv.y * 0.18 + tA * 0.25)).a;
    float filament1 = smoothstep(0.22, 0.88, mix(rays1, rays1b, 0.46));
    float density1 = smoothstep(0.20, 0.84, warp1 * 0.56 + warp1b * 0.44);
    float silk1 = env1 * (0.28 + 0.72 * filament1) * (0.34 + 0.66 * density1);

    // Authentic Nordic aurora vertical spectrum (sRGB->Linear):
    // base: #17505C / #267565 -> mid: #30627A + #65AFA0 -> upper tip: #555C88
    vec3 aDeepTeal  = vec3(0.009, 0.082, 0.108); // #17505C
    vec3 aEmerald   = vec3(0.020, 0.178, 0.130); // #267565
    vec3 aIceBlue   = vec3(0.030, 0.122, 0.195); // #30627A
    vec3 aPaleCyan  = vec3(0.115, 0.365, 0.305); // #65AFA0 (restrained)
    vec3 aBlueViol  = vec3(0.072, 0.084, 0.205); // #555C88 (edge only)

    float h1 = clamp(dy1 / (0.26 * spread), 0.0, 1.0);
    vec3 col1 = mix(aDeepTeal, aEmerald, smoothstep(0.0, 0.22, h1) * (0.55 + 0.45 * filament1));
    col1 = mix(col1, aPaleCyan, smoothstep(0.03, 0.18, h1) * (1.0 - smoothstep(0.20, 0.48, h1)) * filament1 * 0.56);
    col1 = mix(col1, aIceBlue, smoothstep(0.26, 0.66, h1));
    col1 = mix(col1, aBlueViol, smoothstep(0.56, 0.96, h1) * 0.65);

    vec3 auroraTotal = col1 * silk1;

    // --- Secondary Higher Veil (skipped only on Low tier bgQuality < 0.5) ---
    if(bgQuality > 0.5){
      float warp2 = texture2D(uNoiseTex, vec2(uv.x * 0.72 - tB * 0.85, 0.78 - tA * 0.38)).r;
      float warp2b = texture2D(uNoiseTex, vec2(uv.x * 1.55 + tA * 0.55, 0.33 + tB * 0.42)).g;
      float arch2 = -0.045 * sin(uv.x * 3.8 + 1.1 - tA * 2.8);
      float baseLine2 = (isSlim > 0.5 ? 0.74 : 0.685)
        + arch2
        - 0.04 * (uv.x - 0.34)
        + (warp2 - 0.5) * 0.14 * spread
        + (warp2b - 0.5) * 0.05;
      float dy2 = uv.y - baseLine2;
      float env2 = smoothstep(-0.042, 0.020, dy2) * exp(-max(0.0, dy2) * (5.6 / spread));
      float rays2 = texture2D(uNoiseTex, vec2(uv.x * 3.8 - warp2 * 0.42 - tB * 1.30, uv.y * 0.24 + tA * 0.40)).b;
      float density2 = smoothstep(0.24, 0.86, warp2 * 0.5 + warp2b * 0.5);
      float silk2 = env2 * (0.34 + 0.66 * rays2) * (0.30 + 0.70 * density2) * 0.72;

      float h2 = clamp(dy2 / (0.22 * spread), 0.0, 1.0);
      vec3 col2 = mix(aIceBlue, aEmerald * 0.90, (1.0 - h2) * 0.50);
      col2 = mix(col2, aBlueViol, smoothstep(0.45, 0.92, h2) * 0.72);
      auroraTotal += col2 * silk2;
    }

    // Calibrated for photographic elegance: clearly felt ~10%-15% silk opacity, local crest <= 19%,
    // always subordinate to the radiant Christmas tree!
    col += min(auroraTotal * auroraGain * auroraMask * 0.44, vec3(0.056, 0.112, 0.116));
  }

  // =========================================================================
  // LAYER 4: BARELY-VISIBLE DISTANT SNOW MOUNTAINS & PINE SHORELINE SILHOUETTE
  // Ultra-low contrast atmospheric blue ridges on left & flanks;
  // dips cleanly behind the Christmas tree and dissolves gently across right text zone.
  // =========================================================================
  if(horizonVis > 0.01 && bgQuality > 0.45){
    float awayFromTree = smoothstep(0.05, 0.26, abs(uv.x - treeScreenX));
    float awayFromText = isSlim > 0.5 ? 1.0 : (1.0 - 0.92 * smoothstep(0.46, 0.72, uv.x) * (0.48 + 0.52 * textDarken));
    float ridgeEnvelope = (0.30 + 0.70 * awayFromTree) * awayFromText;

    // Farther misty snow mountain range (2 smooth noise octaves, zero sharp texture)
    float m1 = texture2D(uNoiseTex, vec2(uv.x * 0.92 + 0.14, 0.18)).r;
    float m2 = texture2D(uNoiseTex, vec2(uv.x * 2.15 + 0.41, 0.52)).g;
    float mHeight = (0.014 + (0.058 * m1 + 0.026 * m2) * ridgeEnvelope) * (isSlim > 0.5 ? 0.78 : 1.0);
    float mTop = horizonY + mHeight;
    float mMask = (1.0 - smoothstep(mTop - 0.015, mTop + 0.008, uv.y)) * smoothstep(horizonY - 0.012, horizonY + 0.008, uv.y);

    // Subtle aerial-perspective mountain silhouette (nearly blending into glacier-mist horizon)
    float mCrestSnow = smoothstep(mTop - 0.024, mTop - 0.002, uv.y) * 0.26;
    vec3 mountainCol = mix(vec3(0.0020, 0.0068, 0.0175), vec3(0.0062, 0.0165, 0.0325), mCrestSnow + 0.25 * m1);
    col = mix(col, mountainCol, mMask * 0.60 * horizonVis * (0.35 + 0.65 * awayFromText));

    // Closer distant pine treeline silhouette along lake shore (deep blue-black, soft hazy crown)
    float pineBase = texture2D(uNoiseTex, vec2(uv.x * 1.9 + 0.73, 0.35)).g;
    float pineTips = texture2D(uNoiseTex, vec2(uv.x * 9.5 + 0.19, 0.82)).b;
    float pineEnvelope = (0.20 + 0.80 * smoothstep(0.04, 0.22, abs(uv.x - treeScreenX))) * (isSlim > 0.5 ? 0.85 : (1.0 - 0.88 * smoothstep(0.50, 0.78, uv.x)));
    float pHeight = (0.005 + (0.017 * pineBase + 0.009 * pineTips) * pineEnvelope) * (isSlim > 0.5 ? 0.72 : 1.0);
    float pTop = horizonY + pHeight;
    float pMask = (1.0 - smoothstep(pTop - 0.008, pTop + 0.005, uv.y)) * smoothstep(horizonY - 0.008, horizonY + 0.005, uv.y);
    vec3 pineCol = vec3(0.0009, 0.0030, 0.0082);
    col = mix(col, pineCol, pMask * 0.68 * horizonVis * (0.25 + 0.75 * awayFromText));
  }

  // =========================================================================
  // LAYER 5A: LOW-LYING DRIFTING COLD-BLUE LAKE HORIZON MIST (3%-8% opacity)
  // Two gentle mist strata moving slowly horizontally at different speeds.
  // =========================================================================
  if(horizonVis > 0.01){
    float mistBand = exp(-pow((uv.y - (horizonY + 0.008)) * 18.5, 2.0));
    if(mistBand > 0.005){
      float mist1 = texture2D(uNoiseTex, vec2(uv.x * 1.15 - time * 0.0068, uv.y * 3.8 + 0.14)).r;
      float mist2 = texture2D(uNoiseTex, vec2(uv.x * 1.95 - time * 0.0039, uv.y * 5.2 + 0.67)).g;
      float mistShape = smoothstep(0.28, 0.86, mist1 * 0.58 + mist2 * 0.42);
      // Keep tree trunk base clear & respect text sanctuary
      float trunkClear = 0.55 + 0.45 * smoothstep(0.03, 0.18, abs(uv.x - treeScreenX));
      vec3 mistCol = mix(cGlacier, cMistBlue, mist2);
      col += mistCol * mistBand * mistShape * 0.24 * horizonVis * trunkClear * (0.40 + 0.60 * textQuiet);
    }
  }

  // =========================================================================
  // OCCASIONAL DISTANT METEOR (Layer 2 accent)
  // =========================================================================
  col += distantMeteor(uv, time, isSlim, textQuiet) * aboveLake;

  // =========================================================================
  // NATURAL CINEMATIC VIGNETTE & 8-BIT MICRO-DITHERING (no banding, no dead black)
  // =========================================================================
  vec2 vp = (uv - 0.5) * vec2(1.15, 1.05);
  float vig = 1.0 - 0.26 * smoothstep(0.32, 0.96, dot(vp, vp));
  col *= vig;
  // Subtle micro-dither (+/- 0.75/255) eliminates smooth sky gradient color banding
  col += (skyHash(gl_FragCoord.xy) - 0.5) * 0.0009;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
