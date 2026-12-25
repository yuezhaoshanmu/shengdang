import * as T from "three";

// Restored LUSH ORIGINAL Fireworks Scale, Particle Density & Trail Richness on our Zero-GC Object Pool!
// - 240 rays x 84 trail segments = 20,160 points per shell (matching original 260x112 visual richness)
// - Full celebratory climax during 10.1..15.6s (5 grand bursts: gold, rose-coral, amber, aqua-mint & willow finale)
// - ZERO fireworks during handwriting & final greeting (23s+)
// - Zero-GC 4-slot manual click pool + setDrawRange quality scaling
export function fireworks(camera) {
  const RAYS = 240,
    SEGS = 84;
  const TOTAL_VERTS = RAYS * SEGS;
  const pos = new Float32Array(TOTAL_VERTS * 3);
  const seeds = new Float32Array(TOTAL_VERTS * 3);
  let state = 501;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;

  let ptr = 0;
  for (let i = 0; i < RAYS; i++) {
    const s0 = random(),
      s1 = random(),
      s2 = random();
    const rayU = i / RAYS;
    for (let j = 0; j < SEGS; j++) {
      pos[ptr] = rayU;
      pos[ptr + 1] = j / SEGS;
      pos[ptr + 2] = 0;
      seeds[ptr] = s0;
      seeds[ptr + 1] = s1;
      seeds[ptr + 2] = s2;
      ptr += 3;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  geo.setAttribute("seed", new T.BufferAttribute(seeds, 3));

  const VERT = `
    attribute vec3 seed;
    uniform vec2 center;
    uniform float age, willow, mode, radius, aspect, density, glow;
    uniform vec3 tint;
    varying vec3 v;

    void main(){
      float tail=position.y;
      vec2 q=vec2(0.);
      float b=0.;
      vec3 hue=tint;

      if(age < 0.49){
        float u=clamp(age/0.49 - tail*0.32, 0., 1.);
        q=vec2(0.04*sin(3.14159*u), -(center.y+1.)*pow(1.-u, 2.));
        b=step(position.x, 0.006)*0.28*(1.-tail);
        hue=vec3(1.0,0.82,0.50);
      }else{
        float elapsed=age-0.49;
        float z=seed.y*2.-1.;
        float angle=seed.x*6.2831853 + mode*2.4;
        float f=fract(seed.z*78.13);
        float rand=fract(seed.x*732.31+position.y*257.3);

        float life=mix(0.95+1.35*f, 1.85+1.15*f, willow);
        float u=max(0., elapsed - seed.z*0.11);
        float lag=tail*min(u, mix(0.74+0.34*f, 0.96+0.42*f, willow));
        float t=u-lag;

        float speed=(0.38+0.88*seed.z)*sqrt(max(0.02, 1.-z*z));
        float drag=mix(2.28, 1.72, willow);
        vec2 dir=vec2(cos(angle), sin(angle));
        vec2 p=dir*speed*(1.-exp(-drag*t));
        p.y += 0.17*t - mix(0.34, 0.44, willow)*t*t - 0.19*lag*lag;
        p.x += 0.064*t*t + tail*0.017*sin(14.*t+angle);
        p += tail*tail*0.034*vec2(rand-.5, fract(rand*73.)-.5);

        q=p*radius;
        q.x/=max(aspect, 0.76);

        float ash=(1.-smoothstep(0.32*life, life, u))*(1.-tail)*(0.24+0.76*rand);
        float flick=0.70+0.30*sin(38.*elapsed+seed.y*77.+tail*43.);
        b=(1.2+5.4*smoothstep(0.24, 0.88, u))*ash*flick*glow*smoothstep(0.01, 0.24, t)*(0.24+1.38*seed.z);

        // Exact original warm glowing amber-gold & tinted bursts
        hue=mix(vec3(1.,0.29,0.06), vec3(1.,0.80,0.46), exp(-lag*4.0));
        if(seed.x < 0.24) hue=mix(hue, tint, 0.68);
        if(willow > 0.5){
          hue=mix(vec3(1.0,0.92,0.70), vec3(0.96,0.68,0.28), smoothstep(0.15, 1.15, u));
        }

        if(position.x==0. && tail==0.){
          q=vec2(0.);
          b=exp(-elapsed*10.)*1.55*glow;
          hue=vec3(1.0,0.90,0.68);
        }
      }

      if(b < 0.003){
        gl_Position=vec4(2.,2.,2.,1.);
        v=vec3(0.);
        return;
      }
      gl_Position=vec4(center+q, 0., 1.);
      float pt=(2.4+2.0*seed.z+min(2.0, b))*(1.-0.45*tail);
      if(age>=0.49 && position.x==0. && tail==0.) pt=46.;
      gl_PointSize=clamp(pt*density, 1., 46.);
      v=hue*b*1.38;
    }`;

  const FRAG = `
    varying vec3 v;
    void main(){
      vec2 d=gl_PointCoord-.5;
      float r2=dot(d,d);
      if(r2>0.25) discard;
      float soft=exp(-18.*r2)*smoothstep(0.25, 0.05, r2);
      gl_FragColor=vec4(v*soft, soft);
    }`;

  function createSlot(id, start, x, y, color, r, manual, willow) {
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        age: { value: 0 },
        willow: { value: willow ? 1 : 0 },
        mode: { value: id % 3 },
        glow: { value: 1 },
        tint: { value: new T.Color(color) },
        radius: { value: r },
        aspect: { value: 1 },
        density: { value: 1 },
        center: { value: new T.Vector2(x, y) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    const p = new T.Points(geo, mat);
    p.frustumCulled = false;
    p.renderOrder = 15;
    p.visible = false;
    camera.add(p);
    return { p, start, manual, willow, x, y, r, active: !manual };
  }

  // Restored lush festive firework climax (10.1..15.6s, exact original palette & rich bloom scale!)
  const autoSpecs = [
    [10.1, -0.61, 0.48, 0xffbb58, 0.52, false],
    [10.65, 0.60, 0.53, 0xff6885, 0.48, false],
    [11.6, -0.65, 0.44, 0xffb965, 0.54, false],
    [12.35, 0.64, 0.42, 0x91ffed, 0.49, false],
    [13.15, -0.52, 0.50, 0xffcc77, 0.54, true], // Grand golden willow finale before wish star
  ];
  const autoSlots = autoSpecs.map(([t, x, y, c, r, w], i) =>
    createSlot(i, t, x, y, c, r, false, w),
  );

  const manualPool = Array.from({ length: 4 }, (_, i) =>
    createSlot(i + 5, -999, 0, 0, 0xffc36d, 0.45, true, false),
  );
  const manualColors = [0xffc36d, 0xff7595, 0x91ffed, 0xffd27a];
  let manualIdx = 0;
  let lastRatio = -1;

  return {
    launch(t, x, y) {
      let slot = manualPool.find((s) => !s.active);
      if (!slot) {
        slot = manualPool.reduce((oldest, cur) =>
          cur.start < oldest.start ? cur : oldest,
        );
      }
      const col = manualColors[manualIdx++ % manualColors.length];
      slot.start = t;
      slot.x = (x * 2) / innerWidth - 1;
      slot.y = 1 - (2 * y) / innerHeight;
      slot.r = 0.45;
      slot.willow = manualIdx % 3 === 0;
      slot.active = true;
      const u = slot.p.material.uniforms;
      u.center.value.set(slot.x, slot.y);
      u.radius.value = slot.r;
      u.tint.value.setHex(col);
      u.willow.value = slot.willow ? 1 : 0;
    },
    clearManual() {
      for (const s of manualPool) {
        s.active = false;
        s.p.visible = false;
      }
    },
    tick(t, ratio = 1, renderHeight = 1080) {
      if (ratio !== lastRatio) {
        lastRatio = ratio;
        const activeRays = Math.max(80, Math.floor(RAYS * ratio));
        geo.setDrawRange(0, activeRays * SEGS);
      }
      const density = Math.min(1.0, Math.max(0.5, renderHeight / 1500));
      const narrow = camera.aspect < 0.95;

      for (const s of autoSlots) {
        const a = t - s.start;
        const maxAge = s.willow ? 3.05 : 2.65;
        const show = t >= s.start && a < maxAge;
        s.p.visible = show;
        if (!show) continue;
        const u = s.p.material.uniforms;
        u.age.value = a;
        const bloomAge = Math.max(0, a - 0.49);
        u.glow.value =
          Math.max(0, 1 - bloomAge / (s.willow ? 2.55 : 2.15)) *
          (s.willow ? 0.96 : 0.88);
        u.center.value.set(
          narrow ? Math.sign(s.x) * 0.52 : s.x,
          narrow ? s.y + 0.06 : s.y,
        );
        u.radius.value = s.r * (narrow ? 0.68 : 1);
        u.aspect.value = camera.aspect;
        u.density.value = density;
      }

      for (const s of manualPool) {
        if (!s.active) continue;
        const a = t - s.start;
        const maxAge = s.willow ? 3.0 : 2.6;
        if (a < -0.25 || a >= maxAge) {
          s.active = false;
          s.p.visible = false;
          continue;
        }
        s.p.visible = a >= 0;
        if (!s.p.visible) continue;
        const u = s.p.material.uniforms;
        u.age.value = a;
        const bloomAge = Math.max(0, a - 0.49);
        u.glow.value =
          Math.max(0, 1 - bloomAge / (s.willow ? 2.5 : 2.1)) * 0.85;
        u.aspect.value = camera.aspect;
        u.density.value = density;
      }
    },
  };
}
