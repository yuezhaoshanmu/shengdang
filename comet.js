import { gifts } from "./gifts.js";
import * as T from "three";

// Restored FULL ORIGINAL Golden Stardust & Comet Trails accompanying the gift burst (10.0..15.85s):
// Exact original 24,000 stardust points + 1,500 x 12 bright exposure trails = 42,000 GPU points!
// Stratified with bright comet trails first so setDrawRange preserves hero trails on Med/Low.
export function comets(scene) {
  const presents = gifts(scene);
  const g = new T.BufferGeometry(),
    data = [];
  let seed = 169;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  // Priority: 1,500 hero stars with 12-segment exposure trails first
  for (let i = 0; i < 1500; i++) {
    const h = rand() * 2 - 1,
      a = rand();
    for (let j = 0; j <= 12; j++) data.push(h, a, j / 12);
  }
  // Ambient swirling stardust cloud (22,500 points)
  for (let i = 0; i < 22500; i++) {
    data.push(rand() * 2 - 1, rand(), 0);
  }
  const TOTAL = data.length / 3;
  g.setAttribute("position", new T.Float32BufferAttribute(data, 3));

  const uniforms = { time: { value: 0 }, px: { value: 1 }, span: { value: 1 } };
  const mesh = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        uniform float time,px,span;
        varying vec3 light;
        varying float spark;
        void main(){
          float h=position.x, lon=position.y*6.283185, tail=position.z;
          float w=fract(position.y*4973.71), v=fract(position.y*775.3);
          float t=time-.075*v-tail*.064;
          float open=1.-pow(1.-clamp((t-10.0)/(.26+.53*fract(lon*28.)),0.,1.),3.);
          float back=smoothstep(13.45,15.75,t);
          float k=open*(1.-back);
          float a=lon+(t-10.)*(.41+.18*h)+1.55*back;
          float r=sqrt(max(0.,1.-h*h));
          vec3 n=vec3(r*cos(a),h,r*sin(a));
          float tilt=.39*sin(time*.83);
          n.xy=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*n.xy;
          float radius=2.98+.18*(v-.5)+.045*sin(lon*7.+t*2.);
          vec3 p=mix(
            vec3(.74*(1.-h)*cos(a),2.64+2.19*h,.74*(1.-h)*sin(a)),
            vec3(0.,2.64,0.)+n*radius*span*vec3(1.54,1.075,1.31)*(.13+1.25*pow(v,.46)),
            k
          );
          float front=smoothstep(-.15,.35,p.z);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          spark=step(.995,w)*(1.-step(.01,tail));
          float tw=.5+.5*sin(time*4.+v*437.);
          float wave=.5+.5*sin(h*14.+4.*lon+2.3*sin(lon*3.+h*4.)+.6*t);
          float power=mix(.065,1.,pow(w,5.))*(.42+wave*wave*1.2);
          light=mix(vec3(1.,.77,.46),vec3(.63,.87,1.),smoothstep(.28,.76,wave))
            *(.4+tw)*power*smoothstep(10.0,10.18,t)*(1.-smoothstep(15.0,15.85,t))*(.36+.64*front);
          light*=1.38+2.1*exp(-pow(abs(time-10.22)*6.5,2.));
          if(tail>0.) light*=(.34+.7*(1.-open))*(1.-tail);
          gl_PointSize=clamp(px*9./max(.2,-mv.z)*(2.6+6.8*w*w+spark*20.), 1., 24.);
          light*=1.+spark*2.6;
        }`,
      fragmentShader: `
        varying vec3 light;varying float spark;
        void main(){
          vec2 q=abs(gl_PointCoord-.5)*2.;
          float r=length(q);
          if(r>1.) discard;
          float glow=mix(exp(-5.*r*r),exp(-9.*r)+exp(-65.*min(q.x,q.y)-4.*r),spark);
          gl_FragColor=vec4(light*glow,1.);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  scene.add(mesh);

  return (t, aspect, giftRatio = 1, cometRatio = 1, renderHeight = 1080) => {
    presents(t, aspect, giftRatio);
    const show = t > 9.85 && t < 16.0;
    mesh.visible = show;
    if (!show) return;
    g.setDrawRange(0, Math.max(8000, Math.floor(TOTAL * cometRatio)));
    uniforms.time.value = t;
    uniforms.span.value = Math.min(1, 0.72 * Math.max(0.72, aspect));
    uniforms.px.value = renderHeight / 1080;
  };
}
