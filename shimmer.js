// Ultra-subtle water-surface shimmer dust when the silk-thread star touches the lake (15.8..18.5s).
// Removed the thick bright golden ring completely so only whisper-fine glints appear.
export function shimmer(T, scene) {
  let seed = 251225;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const n = 260,
    pos = new Float32Array(n * 3),
    attr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2,
      r = 0.2 + 2.8 * Math.pow(rand(), 0.72);
    pos.set([Math.cos(a) * r, -0.214 + rand() * 0.006, Math.sin(a) * r], i * 3);
    attr.set([rand(), rand(), rand()], i * 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new T.BufferAttribute(attr, 3));
  const m = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDpr: { value: Math.min(devicePixelRatio || 1, 1.5) },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float uTime,uDpr;
      attribute vec3 aSeed;
      varying vec4 vGlow;
      void main(){
        float t=uTime-16.0;
        float r=length(position.xz);
        float rad=0.18+max(0.,t)*1.05;
        float crest=exp(-pow((r-rad)*12., 2.));
        float fade=smoothstep(0.,0.22,t)*(1.-smoothstep(1.1,2.2,t));
        float glow=crest*fade*(0.35+0.65*aSeed.y);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(uDpr*(1.0+1.1*aSeed.z)*8.0/max(1.,-mv.z), 1., 5.0);
        vGlow=vec4(mix(vec3(.86,.72,.46),vec3(.76,.82,.92),aSeed.x), glow*0.14);
      }`,
    fragmentShader: `
      varying vec4 vGlow;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        if(d>1.) discard;
        gl_FragColor=vec4(vGlow.rgb, vGlow.a*exp(-4.2*d*d));
      }`,
  });
  const dust = new T.Points(g, m);
  dust.visible = false;
  scene.add(dust);
  return (t) => {
    dust.visible = t >= 15.95 && t < 18.4;
    if (!dust.visible) return;
    m.uniforms.uTime.value = t;
  };
}
