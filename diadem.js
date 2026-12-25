// Restored radiant 8-blade faceted diamond-gold crown star with refined natural starburst.
export function diadem(T, parent) {
  const group = new T.Group();
  group.position.y = 5.45;
  parent.add(group);
  const phase = { value: 0 },
    appear = { value: 1 },
    response = { value: 0 },
    vertices = [],
    tones = [];
  function point(i, radius, z) {
    const a = (i * Math.PI) / 8;
    return [radius * Math.cos(a), radius * Math.sin(a) * 1.11, z];
  }
  function facet(a, b, c, tone) {
    vertices.push(...a, ...b, ...c);
    tones.push(tone, tone, tone);
  }
  // Exact original radii (0.228 / 0.322 / 0.281) & bevel structure
  for (let j = 0; j < 16; j += 2) {
    const r = j % 4 ? 0.228 : j % 8 ? 0.322 : 0.281;
    const tip = point(j, r, 0);
    for (const side of [-1, 1]) {
      const root = point(j + side, 0.104, 0);
      const bevel = point(j + side * 0.41, 0.151, 0.029);
      const ridge = point(j, r * 0.56, 0.069);
      const inner = point(j + side, 0.079, 0.087);
      const table = point(j, 0.095, 0.11);
      const lit = side > 0 ? 0.74 : 0.15;
      facet(tip, root, bevel, 0.96);
      facet(tip, bevel, ridge, lit);
      facet(ridge, bevel, inner, 1 - lit);
      facet(bevel, root, inner, lit * 0.55);
      facet(ridge, inner, table, lit + 0.04);
      facet(table, inner, [0, 0, 0.144], 0.48 + 0.39 * Math.sin(j + side));
      facet(root, tip, [0, 0, -0.112], lit);
    }
    const end = r + 0.028;
    for (const s of [-1, 1]) {
      const edge = point(j + s * 0.075, end, 0);
      facet(
        edge,
        point(j, end - 0.015, 0.004),
        point(j, end + 0.021, 0.004),
        s > 0 ? 0.97 : 0.52,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("tone", new T.Float32BufferAttribute(tones, 1));
  g.computeVertexNormals();
  const jewel = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { phase, appear, response },
      side: T.DoubleSide,
      transparent: true,
      vertexShader: `
        attribute float tone;
        uniform float phase, appear, response;
        varying vec3 light;
        void main(){
          vec3 n=normalize(normalMatrix*normal);
          if(n.z<0.) n=-n;
          vec3 key=normalize(vec3(.51*sin(phase*2.6),.4*cos(phase*2.0),.85));
          float shine=pow(max(dot(n,key),0.),32.);
          // Restored bright warm golden diamond facets
          light=mix(vec3(.58,.20,.02),vec3(1.52,.98,.34),tone*tone);
          light+=vec3(.92,.84,.76)*shine+vec3(.22,.10,.12)*max(n.y,0.);
          light*=(1.+.28*response)*appear;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float appear;
        varying vec3 light;
        void main(){
          gl_FragColor=vec4(light,appear);
        }`,
    }),
  );
  group.add(jewel);

  const glow = new T.Mesh(
    new T.PlaneGeometry(1.24, 1.24),
    new T.ShaderMaterial({
      uniforms: { phase, appear, response },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 p;
        void main(){
          p=position.xy;
          vec4 q=modelViewMatrix[3];
          q.xy+=p*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*q;
        }`,
      fragmentShader: `
        varying vec2 p;
        uniform float phase, appear, response;
        void main(){
          float r=length(p);
          float breath=.88+.12*cos(phase*1.6)+.28*response;
          float halo=.115*exp(-r*6.8);
          float core=.82*exp(-r*r*520.);
          vec2 a=abs(p);
          vec2 d=abs(mat2(.7071,-.7071,.7071,.7071)*p);
          float rays=(exp(-105.*a.y-8.5*a.x)+exp(-105.*a.x-8.5*a.y))*.24;
          rays+=(exp(-130.*d.y-12.*d.x)+exp(-130.*d.x-12.*d.y))*.10;
          vec3 col=vec3(1.,.52,.10)*halo+vec3(1.,.88,.58)*(core+rays);
          gl_FragColor=vec4(col*breath*appear*(1.-smoothstep(.42,.60,r)),1.);
        }`,
    }),
  );
  glow.renderOrder = 8;
  group.add(glow);

  return (t, clock = t, responsePulse = 0) => {
    phase.value = clock * 0.85;
    // Appears smoothly as opening convergence nears completion
    const emergence = T.MathUtils.smoothstep(t, 5.2, 7.6);
    appear.value = emergence;
    response.value = responsePulse;
    group.scale.setScalar(0.65 + 0.35 * emergence + 0.04 * responsePulse);
    group.rotation.y = -(parent.parent?.rotation.y ?? 0);
    jewel.rotation.y = 0.28 * Math.sin(phase.value * 1.1);
    jewel.rotation.x = 0.11 * Math.sin(phase.value * 0.8);
  };
}
