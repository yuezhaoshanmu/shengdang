import * as T from "three";
import { SNOW_CONFIG } from "./config.js";

// Long-lived natural winter snowfall density curve across the 30.5s narrative:
// Present gently from the very beginning (0-3s), never pops in/out, settles at quiet 100% snowfall.
function targetSnowDensity(t) {
  const lerp = T.MathUtils.lerp;
  const sm = T.MathUtils.smoothstep;
  if (t < 3.0) return lerp(0.45, 0.52, sm(t, 0.0, 3.0));
  if (t < 10.0) return lerp(0.52, 0.62, sm(t, 3.0, 9.5));
  if (t < 15.5) return lerp(0.62, 0.46, sm(t, 10.0, 11.8));
  if (t < 20.0) return lerp(0.46, 0.88, sm(t, 15.5, 19.6));
  if (t < 26.0) return lerp(0.88, 0.82, sm(t, 20.0, 23.5));
  return lerp(0.82, 1.0, sm(t, 26.0, 29.8));
}

// 100% GPU-driven Natural 3-Layer Snowfall System:
// - 65% far (0.6-1.25px, alpha 0.15-0.34), 30% mid (1.25-2.5px, alpha 0.30-0.56), 5% near (3-5px, soft focus)
// - Linear RGB capped strictly below bloomThreshold so snowflakes NEVER bloom or mimic stars
// - ~70% density reduction across English & Chinese typography zone with soft feathered edges
// - Zero CPU per-frame loop, zero buffer uploads, single GPU Draw Call!
export function flurries(scene) {
  let seed = 20261225;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  // Stratify order: Near (5%) -> Mid (30%) -> Far (65%) so quality scaling trims far flakes first
  const flakes = [];
  function addLayer(layerId, cfg, zMin, zMax, xHalf, yMin, yMax) {
    for (let i = 0; i < cfg.count; i++) {
      let x = (rand() * 2 - 1) * xHalf;
      if (layerId === 2) {
        const side = i % 2 === 0 ? -1 : 1;
        x = side * (1.7 + rand() * (xHalf - 1.7));
      }
      const y = yMin + rand() * (yMax - yMin);
      const z = zMin + rand() * (zMax - zMin);
      const u = rand();
      flakes.push({
        layer: layerId,
        x,
        y,
        z,
        xHalf,
        yMin,
        yMax,
        sizePx: cfg.sizeMinPx + (cfg.sizeMaxPx - cfg.sizeMinPx) * u,
        baseOpacity:
          cfg.opacityMin +
          (cfg.opacityMax - cfg.opacityMin) * (0.2 + 0.8 * rand()),
        fallSpeed: cfg.speedMin + (cfg.speedMax - cfg.speedMin) * rand(),
        driftX: (rand() - 0.5) * (layerId === 2 ? 0.15 : 0.08),
        windResp: 0.55 + 0.85 * rand(),
        rotSpeed: (rand() - 0.5) * (layerId === 1 ? 1.2 : 0.6),
        phase: rand() * 100,
        birth: (i + rand() * 0.65) / cfg.count,
        shapeSeed: rand(),
      });
    }
  }

  addLayer(2, SNOW_CONFIG.near, 3.8, 5.8, 4.1, -0.1, 6.2);
  addLayer(1, SNOW_CONFIG.mid, -2.2, 2.8, 5.6, -0.22, 7.2);
  addLayer(0, SNOW_CONFIG.far, -9.8, -2.4, 8.6, -0.22, 8.2);

  const TOTAL = flakes.length;
  const initPos = new Float32Array(TOTAL * 3);
  const aAttr = new Float32Array(TOTAL * 4);
  const aMotion = new Float32Array(TOTAL * 4);
  const aBounds = new Float32Array(TOTAL * 4);
  const aShape = new Float32Array(TOTAL);

  for (let i = 0; i < TOTAL; i++) {
    const f = flakes[i];
    initPos.set([f.x, f.y, f.z], i * 3);
    aAttr.set([f.sizePx, f.baseOpacity, f.layer, f.rotSpeed], i * 4);
    aMotion.set([f.fallSpeed, f.driftX, f.windResp, f.phase], i * 4);
    aBounds.set([f.xHalf, f.yMin, f.yMax, f.birth], i * 4);
    aShape[i] = f.shapeSeed;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(initPos, 3));
  geo.setAttribute("aAttr", new T.BufferAttribute(aAttr, 4));
  geo.setAttribute("aMotion", new T.BufferAttribute(aMotion, 4));
  geo.setAttribute("aBounds", new T.BufferAttribute(aBounds, 4));
  geo.setAttribute("aShape", new T.BufferAttribute(aShape, 1));

  const uniforms = {
    uSimTime: { value: 0 },
    uWind: { value: SNOW_CONFIG.windStrength },
    uSpeedMul: { value: SNOW_CONFIG.speedMultiplier },
    uScale: { value: 1 },
    uDensity: { value: 0.45 },
    uTreeAssembled: { value: 1 },
    uWishPos: { value: new T.Vector3(0, -100, 0) },
    uWishActive: { value: 0 },
    uTextBounds: { value: new T.Vector4(0.5, 0.35, 0.94, 0.72) },
    uTextProtect: { value: 0 },
    uResponseGlow: { value: 0 },
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: T.NormalBlending,
    vertexShader: `
      attribute vec4 aAttr, aMotion, aBounds;
      attribute float aShape;
      uniform float uSimTime, uWind, uSpeedMul, uScale, uDensity, uTreeAssembled, uWishActive, uTextProtect, uResponseGlow;
      uniform vec3 uWishPos;
      uniform vec4 uTextBounds;
      varying vec3 vColor;
      varying float vAlpha, vLayer, vRot, vShape;

      float hash21(vec2 p){
        p=fract(p*vec2(123.34,456.21));
        p+=dot(p,p+45.32);
        return fract(p.x*p.y);
      }
      float snoise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(
          mix(hash21(i), hash21(i+vec2(1.,0.)), f.x),
          mix(hash21(i+vec2(0.,1.)), hash21(i+vec2(1.,1.)), f.x),
          f.y
        )*2.-1.;
      }

      void main(){
        float sizePx=aAttr.x, baseOp=aAttr.y, layer=aAttr.z, rotSpeed=aAttr.w;
        float fallSpeed=aMotion.x, driftX=aMotion.y, windResp=aMotion.z, phase=aMotion.w;
        float xHalf=aBounds.x, yMin=aBounds.y, yMax=aBounds.z, birth=aBounds.w;

        float alive=smoothstep(birth-0.12, birth+0.12, uDensity);
        if(alive < 0.004){
          gl_Position=vec4(2.,2.,2.,1.);
          vAlpha=0.;
          return;
        }

        // Smooth continuous GPU air-flow kinematics (every flake has unique speed, phase & drift)
        float st=uSimTime;
        float hSpan=yMax-yMin;
        float hover=snoise(vec2(phase*0.17+st*0.16, position.x*0.21))*0.20;
        float yRaw=position.y - fallSpeed*uSpeedMul*(st + hover);
        float y=yMin + mod(yRaw-yMin, hSpan);

        float globalWind=uWind*(0.32 + 0.45*snoise(vec2(st*0.04, 1.37)) + 0.25*snoise(vec2(st*0.085, 8.21)));
        float nX=snoise(vec2(position.x*0.16+st*0.14, y*0.20+phase*0.37));
        float nZ=snoise(vec2(position.z*0.18+st*0.10, y*0.17+phase*0.73));
        float xSpan=xHalf*2.0;
        float xRaw=position.x + (driftX + globalWind*0.36*windResp)*st + nX*0.82*windResp;
        float x=-xHalf + mod(xRaw+xHalf, xSpan);
        float z=position.z + nZ*0.40*windResp;

        vec4 worldPos=modelMatrix*vec4(x, y, z, 1.0);
        vec4 mv=viewMatrix*worldPos;
        vec4 clip=projectionMatrix*mv;
        gl_Position=clip;

        // Smooth fade at top entry & strict fade before touching lake surface (y = -0.22)
        float waterFade=smoothstep(-0.22, 0.36, worldPos.y);
        float topFade=smoothstep(yMax, yMax-1.15, worldPos.y);

        // 3D cone occlusion for far snow behind the tree
        float treeOccl=1.0;
        if(layer < 0.5 && uTreeAssembled > 0.05){
          vec3 camToFlake=worldPos.xyz-cameraPosition;
          vec3 camToTree=vec3(0., 2.6, 0.)-cameraPosition;
          float flakeDist=length(camToFlake);
          float treeDist=length(camToTree);
          if(flakeDist > treeDist){
            vec3 rayDir=camToFlake/max(0.001, flakeDist);
            float tAxis=max(0., -dot(cameraPosition.xz, rayDir.xz)/max(0.0001, dot(rayDir.xz, rayDir.xz)));
            vec3 hit=cameraPosition+rayDir*tAxis;
            if(hit.y > 0.05 && hit.y < 5.45){
              float coneR=1.92*pow(1.-hit.y/5.45, 0.91);
              float inside=1.-smoothstep(coneR*0.62, coneR*1.04, length(hit.xz));
              treeOccl=1.-inside*0.78*uTreeAssembled;
            }
          }
        }

        // Dynamic text protection zone (~70% reduction for far/mid, 100% clear for near flakes)
        vec2 ndc=clip.xy/max(0.0001, clip.w);
        vec2 screenUv=vec2(ndc.x*0.5+0.5, 0.5-ndc.y*0.5);
        float textMask=1.0;
        if(uTextProtect > 0.01){
          vec2 boxCenter=(uTextBounds.xy+uTextBounds.zw)*0.5;
          vec2 boxHalf=(uTextBounds.zw-uTextBounds.xy)*0.5;
          vec2 q=max(abs(screenUv-boxCenter)-boxHalf, 0.0);
          float feather=layer > 1.5 ? 0.14 : 0.10;
          float insideZone=1.-smoothstep(0.0, feather, length(q));
          textMask=1.-insideZone*(layer > 1.5 ? 1.0 : 0.72)*uTextProtect;
        }

        // Cool Nordic snow white (#DCE6F2) capped strictly below Bloom threshold (< 0.72 linear)
        // Subtle champagne-gold warm light catch when drifting near the tree lights, recovering cool white away from tree
        vec3 baseCol=layer<0.5 ? vec3(0.46,0.56,0.69) : vec3(0.62,0.69,0.77);
        float dStar=length(worldPos.xyz-vec3(0., 5.45, 0.));
        float starWarm=exp(-dStar*dStar*0.24)*uTreeAssembled;
        float yClamped=clamp(worldPos.y, 0.18, 5.28);
        float treeR=1.96*pow(1.-yClamped/5.45, 0.91);
        float dRadial=abs(length(worldPos.xz)-treeR);
        float dVert=abs(worldPos.y-yClamped);
        float garlandWarm=exp(-(dRadial*dRadial+dVert*dVert)*0.48)*uTreeAssembled*(0.88+0.26*uResponseGlow);
        float wishWarm=uWishActive*exp(-dot(worldPos.xyz-uWishPos, worldPos.xyz-uWishPos)*0.35);
        float warmInfluence=clamp(starWarm*0.34+garlandWarm*0.28+wishWarm*0.40, 0., 0.46);

        vec3 col=mix(baseCol, vec3(0.76,0.64,0.45), warmInfluence);
        vColor=min(col, vec3(0.72)); // Strictly below bloomThreshold so snow never blooms!
        vAlpha=baseOp*alive*waterFade*topFade*treeOccl*textMask;
        vLayer=layer;
        vRot=phase+rotSpeed*st;
        vShape=aShape;

        float nearScale=layer>1.5 ? clamp(8.0/max(1.8, -mv.z), 0.8, 1.2) : 1.0;
        gl_PointSize=clamp(sizePx*uScale*nearScale, 1.0, 9.0);
        if(vAlpha < 0.004) gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha, vLayer, vRot, vShape;

      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float c=cos(vRot), s=sin(vRot);
        vec2 p=mat2(c,-s,s,c)*uv;

        float mask=0.;
        if(vLayer < 0.5){
          float d=dot(p,p);
          if(d>1.) discard;
          mask=exp(-2.4*d)*(1.-smoothstep(0.65, 1.0, d));
        }else if(vLayer < 1.5){
          float ang=atan(p.y, p.x);
          float irreg=1.0+0.15*sin(ang*3.0+vShape*18.0)+0.10*cos(ang*5.0-vShape*11.0);
          vec2 q=vec2(p.x*1.12, p.y*0.92)*irreg;
          float d=dot(q,q);
          if(d>1.) discard;
          mask=exp(-2.2*d)*(1.-smoothstep(0.55, 1.0, d));
        }else{
          // Subtle natural near-lens soft focus (compact 3-5px, never a giant white blob)
          float r=length(p);
          if(r>1.) discard;
          mask=exp(-2.6*r*r)*(1.-smoothstep(0.58, 1.0, r));
        }

        float a=vAlpha*mask;
        if(a < 0.002) discard;
        gl_FragColor=vec4(vColor, a);
      }`,
  });

  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 22;
  scene.add(points);

  const dropOut = { x: 0, z: 0, strength: 0.55 };
  let lastDropBucket = -1;

  return (t, physDt = 0, ctx = {}) => {
    const {
      clock = t,
      treeAssembled = 1,
      wishPos = null,
      textBounds = null,
      textProtect = 0,
      responseGlow = 0,
      snowRatio = 1,
      renderDpr = 1,
    } = ctx;

    uniforms.uSimTime.value = clock;
    const density = targetSnowDensity(t) * SNOW_CONFIG.densityMultiplier;
    uniforms.uDensity.value = density;
    uniforms.uTreeAssembled.value = treeAssembled;
    uniforms.uResponseGlow.value = responseGlow;

    const heightRatio = Math.min(1.25, Math.max(0.8, (innerHeight || 1080) / 1080));
    uniforms.uScale.value = renderDpr * heightRatio;

    geo.setDrawRange(0, Math.max(24, Math.floor(TOTAL * snowRatio)));
    points.visible = density > 0.005;

    if (wishPos) {
      uniforms.uWishPos.value.copy(wishPos);
      uniforms.uWishActive.value = 1;
    } else {
      uniforms.uWishActive.value = 0;
    }

    if (textBounds) {
      uniforms.uTextBounds.value.set(
        textBounds.minX,
        textBounds.minY,
        textBounds.maxX,
        textBounds.maxY,
      );
      uniforms.uTextProtect.value = textProtect;
    } else {
      uniforms.uTextProtect.value = 0;
    }

    let snowDrop = null;
    if (physDt > 0 && density > 0.35) {
      const bucket = Math.floor(clock / 3.4);
      if (bucket !== lastDropBucket) {
        lastDropBucket = bucket;
        const a = ((bucket * 1.6180339) % 1) * Math.PI * 2;
        const r = 1.2 + ((bucket * 0.7548776) % 1) * 2.4;
        dropOut.x = Math.cos(a) * r;
        dropOut.z = Math.sin(a) * r;
        snowDrop = dropOut;
      }
    }
    return snowDrop;
  };
}
