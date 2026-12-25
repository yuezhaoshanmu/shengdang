// Restored FULL ORIGINAL 3,600-particle interwoven golden starlight filaments & trailing dust (16.0..19.95s):
// Three luminous golden silk filaments + sparkling suspended dust + radiant diamond starlight head!
export function wishFlight(T, scene) {
  const group = new T.Group(),
    clock = { value: 0 };
  group.name = "wish-flight";
  scene.add(group);
  const shader = (vertexShader, fragmentShader) =>
    new T.ShaderMaterial({
      uniforms: { clock },
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
  const path = `
    uniform float clock;
    float easePace(float u){
      float s=clamp(u, 0., 1.);
      return s*s*s*(s*(s*6.-15.)+10.);
    }
    vec3 flight(float t){
      float u=clamp((t-16.0)/3.95, 0., 1.);
      float k=mix(u*(1.+u-u*u), easePace(u), 0.45);
      float a=12.56637*k;
      float r=(1.33+0.88*smoothstep(0.,0.12,u))*pow(max(0.,1.-k),0.86);
      float y=-0.22+5.67*k+0.46*sin(3.14159265*u)*exp(-3.8*u);
      return vec3(sin(a)*r, y, cos(a)*r);
    }
    float fade(){return smoothstep(15.7,16.15,clock)*(1.-smoothstep(19.90,20.38,clock));}
  `;

  // Restored radiant faceted diamond star head
  const star = new T.Mesh(
    new T.PlaneGeometry(0.96, 0.96),
    shader(
      path +
        `
    varying vec2 q; varying float power;
    void main(){
      float rise=smoothstep(15.95,16.25,clock);
      float pulse=exp(-pow(abs(clock-16.0)*5.,2.))+exp(-pow(abs(clock-19.95)*5.5,2.));
      float size=(0.88+0.06*sin(clock*5.)+0.34*pulse)*(0.68+0.32*rise);
      vec4 p=modelViewMatrix*vec4(flight(clock),1.);
      p.xy+=position.xy*size*vec2(1.,mix(0.62,1.12,rise));
      float a=0.16*sin(clock*3.)+0.12*rise;
      q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*2.05;
      q.x+=(1.-rise)*0.04*sin(48.*q.y+clock*8.);
      power=fade()*(0.58+0.42*rise+0.48*pulse);
      gl_Position=projectionMatrix*p;
    }`,
      `
    varying vec2 q; varying float power;
    void main(){
      vec2 p=abs(q); float r=length(q);
      if(r>1.) discard;
      float d=max(p.x,p.y)+3.9*min(p.x,p.y);
      float facet=(1.-smoothstep(0.36,0.41,d))*(0.94+0.42*sign(q.x*q.y)*sign(p.y-p.x));
      float rays=exp(-68.*min(p.x,p.y)-4.2*r);
      float core=exp(-115.*r*r);
      vec3 light=vec3(1.,0.58,0.16)*(0.68*exp(-9.*r*r)+0.85*rays)
        +vec3(1.,0.85,0.62)*facet+vec3(2.3,1.95,1.65)*core;
      gl_FragColor=vec4(light, power*(1.-smoothstep(0.78,1.,r)));
    }`,
    ),
  );
  star.frustumCulled = false;
  star.renderOrder = 11;
  group.add(star);

  // Restored exact original 3,600 particles: 3 interwoven golden filaments + suspended starlight dust + delicate water lift-off splash
  const count = 3600,
    data = new Float32Array(count * 3);
  let seed = 1928;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < count; j++) data.set([j, random(), random()], j * 3);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(data, 3));
  const glints = new T.Points(
    geo,
    shader(
      path +
        `
    varying vec3 color;
    void main(){
      float id=position.x, h=position.y, k=position.z;
      float a=6.283185*h, age=clock-16.0;
      float gain=0., size=0.015+0.038*k*k;
      vec3 p=flight(16.0);
      if(id < 2650.){
        bool spine=id < 1050.;
        float f=spine ? floor(id/3.)/350. : h;
        float t=clock - f*(spine ? 0.76 : 1.08);
        p=flight(t);
        float theta=spine ? 2.0944*mod(id,3.)+f*8.+clock*3. : k*56.;
        float w=spine ? 0.044*f : 0.21*f*fract(k*321.);
        p+=vec3(cos(theta)*w, sin(theta)*w-(spine ? 0. : 0.21*f*f), w*sin(theta*2.));
        gain=smoothstep(16.0,16.16,t)*pow(1.-f,1.32)*(spine ? 0.56 : 0.80*k);
        gain*=1.-smoothstep(19.86,20.02,t);
        if(spine) size=0.029;
      }else{
        // Sparkling lift-off droplets as the star rises from the lake
        float s=age - 0.13*fract(97.*k);
        float r=s*(0.24+1.05*h);
        p+=vec3(cos(41.*a)*r, s*(0.42+2.3*k-3.5*s), sin(41.*a)*r);
        gain=step(0.,s)*smoothstep(-0.22,-0.14,p.y)*(0.24+0.78*k)*(1.-smoothstep(0.55,1.4,s));
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      if(gain < 0.002) gl_Position=vec4(2.,2.,2.,1.);
      gl_PointSize=clamp(size*1200./max(0.12,-mv.z), 1.2, 11.5);
      color=mix(vec3(1.,0.54,0.08), vec3(1.,0.89,0.74), k)*gain;
    }`,
      `
    varying vec3 color;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float r2=dot(p,p);
      if(r2>0.25) discard;
      gl_FragColor=vec4(color, exp(-16.*r2));
    }`,
    ),
  );
  glints.frustumCulled = false;
  glints.renderOrder = 10;
  group.add(glints);

  const posOut = new T.Vector3();
  return {
    tick(t) {
      clock.value = t;
      group.visible = t >= 15.7 && t < 20.55;
    },
    worldPos(t) {
      if (t < 15.85 || t > 20.2) return null;
      const u = Math.max(0, Math.min(1, (t - 16.0) / 3.95));
      const e = u * u * u * (u * (u * 6 - 15) + 10);
      const k = u * (1 + u - u * u) * 0.55 + e * 0.45;
      const a = 12.56637 * k;
      const sm = Math.min(1, u / 0.12);
      const r =
        (1.33 + 0.88 * (sm * sm * (3 - 2 * sm))) *
        Math.pow(Math.max(0, 1 - k), 0.86);
      const y =
        -0.22 + 5.67 * k + 0.46 * Math.sin(Math.PI * u) * Math.exp(-3.8 * u);
      return posOut.set(Math.sin(a) * r, y, Math.cos(a) * r);
    },
  };
}
