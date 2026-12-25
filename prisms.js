// Opening ice crystals & diamond shards: ~30% fewer, ~20% smaller, restrained ice-refraction edges.
export function prisms(T, parent) {
  const group = new T.Group(),
    gems = [],
    TAU = Math.PI * 2;
  parent.add(group);
  group.visible = false;
  let seed = 73129;
  const R = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { fade: { value: 0 }, time: { value: 0 } },
    vertexShader: `
      attribute vec3 bary;
      attribute float facet;
      varying vec3 B,N,V;
      varying float F;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        B=bary;N=normalMatrix*normal;V=-p.xyz;F=facet;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 B,N,V;
      varying float F;
      uniform float fade,time;
      void main(){
        vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
        float fres=pow(max(0.,1.-abs(dot(n,v))),2.2);
        float k=.5+.5*sin(7.*r.x+4.5*r.y-3.*r.z+F*6.5+time*.55);
        float flash=pow(max(0.,dot(r,normalize(vec3(-.45,.72,.53)))),24.);
        float strip=pow(max(0.,1.-abs(r.y+.38*r.x-.24)),28.);
        vec3 w=smoothstep(vec3(0.),fwidth(B)*1.15,B);
        float edge=1.-min(w.x,min(w.y,w.z));
        // Refined Nordic ice-crystal refraction: deep blue-emerald interior with restrained silver-champagne edges
        vec3 c=mix(vec3(.004,.025,.058),vec3(.045,.26,.34),k*k);
        c=mix(c,vec3(.22,.46,.68),fres*.68+F*.12);
        c+=vec3(.92,.88,.84)*(flash*1.45+strip*.82+edge*(.36+.88*k));
        float distFade=smoothstep(3.2,1.2,length(V))*smoothstep(.35,.95,length(V));
        gl_FragColor=vec4(c,fade*distFade*(.52+.24*k+.08*edge));
      }`,
  });
  // Reduced from 38 -> 26 shards (~32% fewer)
  const COUNT = 26;
  for (let i = 0; i < COUNT; i++) {
    const p = [],
      b = [],
      f = [],
      a = [],
      c = [],
      n = 5 + Math.floor(R() * 4);
    const tri = (x, y, z) => {
      let q = R();
      p.push(...x, ...y, ...z);
      b.push(1, 0, 0, 0, 1, 0, 0, 0, 1);
      f.push(q, q, q);
    };
    for (let j = 0; j < n; j++) {
      let h = (TAU * (j + 0.18 * R())) / n,
        r = 0.78 + 0.22 * R();
      a.push([r * Math.cos(h), r * Math.sin(h), -0.12 + R() * 0.15]);
      c.push([
        0.57 * Math.cos(h + 0.17),
        0.57 * Math.sin(h + 0.17),
        0.39 + 0.15 * R(),
      ]);
    }
    const tip = [R() * 0.4 - 0.2, R() * 0.4 - 0.2, -0.85 - R() * 0.65],
      top = [0.08, -0.06, 0.64];
    for (let j = 0; j < n; j++) {
      let l = (j + 1) % n;
      tri(a[j], a[l], c[j]);
      tri(c[j], a[l], c[l]);
      tri(a[l], a[j], tip);
      tri(c[j], c[l], top);
    }
    const g = new T.BufferGeometry();
    for (const [key, data, s] of [
      ["position", p, 3],
      ["bary", b, 3],
      ["facet", f, 1],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(data, s));
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    group.add(m);
    gems.push({
      m,
      h: (TAU * (i + R())) / COUNT,
      u: R(),
      s: 0.42 + 0.52 * R(),
      v: 0.24 + 0.2 * R(), // Gentler drift so crystals don't rush abruptly at lens
      x: R() * 6,
      y: R() * 6,
      z: R() * 6,
    });
  }
  return (t, dive) => {
    group.visible = dive > 0.002;
    if (!group.visible) return;
    const dt = t - 10.15,
      A = parent.aspect,
      H = Math.tan((parent.fov * Math.PI) / 360) / parent.zoom;
    mat.uniforms.fade.value = Math.min(1, dive * 1.45);
    mat.uniforms.time.value = dt;
    for (const { m, h, u, s, v, x, y, z } of gems) {
      const q = (((u + dt * v) % 1) + 1) % 1,
        r = 0.29 * Math.pow(4.8, q),
        D = 3.1 / Math.pow(4.8, q);
      const th = h + 0.1 * Math.sin(dt * 1.3 + x),
        X = Math.cos(th),
        Y = Math.sin(th),
        L = r / Math.max(Math.abs(X), Math.abs(Y));
      m.position.set(X * L * D * H * A, Y * L * D * H, -D);
      // ~20% smaller main crystal diameter with soft near/far fade
      m.scale.setScalar(
        D *
          H *
          A *
          (0.01 + 0.072 * s * q * q) *
          Math.min(1, q * 10, (1 - q) * 8) *
          Math.sqrt(dive),
      );
      m.rotation.set(
        x + dt * (0.48 + s * 0.7),
        y - dt * (0.85 + v),
        z + dt * 0.6,
      );
      m.renderOrder = 1000 + Math.floor(q * 1000);
    }
  };
}
