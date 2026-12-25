// Quiet Nordic winter lake reflection ("A Silent Christmas Under the Aurora"):
// - Deep midnight blue-black winter lake surface
// - Fine, broken horizontal champagne-gold light streaks from the tree fading softer & darker toward bottom edge
// - Subtle cyan-blue environmental aurora reflection shimmering asynchronously across the water
// - NO thick artificial glowing golden ring: star touch at t=16.0s creates 1-2 razor-thin hairline
//   elliptical ripples (~8%-14% opacity) that gently perturb the reflection over ~2.2s and dissolve!
export function lake(T, parent) {
  const L = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      clock: { value: 0 },
      visibleLight: { value: 1 },
      responseGlow: { value: 0 },
      auroraGain: { value: 0.7 },
      snowDrops: {
        value: [
          new T.Vector4(1.2, 1.4, -10, 0),
          new T.Vector4(-1.5, 1.9, -10, 0),
          new T.Vector4(0.6, 2.6, -10, 0),
        ],
      },
    },
    vertexShader: `
      varying vec2 w;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.0);
        w=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform float time,clock,visibleLight,responseGlow,auroraGain;
      uniform vec4 snowDrops[3];
      varying vec2 w;

      float hash21(vec2 p){
        p=fract(p*vec2(123.34,456.21));
        p+=dot(p,p+45.32);
        return fract(p.x*p.y);
      }
      float vnoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(
          mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
          mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),
          f.y
        );
      }

      void main(){
        float x=w.x, z=w.y, r=length(w);

        // Star touch hairline elliptical water ripple perturbation (t ~ 16.0..18.3s, 2.2s gentle decay)
        float starAge=time-16.0;
        float ripplePerturb=0.0;
        float fineRippleVis=0.0;
        if(starAge > 0.0 && starAge < 2.35){
          // Slightly elliptical distance around touch point (0, 0.85)
          float er=length(vec2(w.x*0.92, (w.y-0.55)*1.12));
          float r1=0.18 + starAge*1.05;
          float r2=max(0.0, r1-0.46);
          float env1=smoothstep(0.0, 0.16, starAge)*(1.-smoothstep(0.95, 2.25, starAge));
          float env2=smoothstep(0.28, 0.48, starAge)*(1.-smoothstep(1.15, 2.35, starAge));
          // Razor-thin hairline crests (narrow Gaussian width, ~8%-14% peak visibility — NO thick glowing band!)
          float crest1=exp(-pow((er-r1)*26.0, 2.0))*env1;
          float crest2=exp(-pow((er-r2)*30.0, 2.0))*env2*0.65;
          ripplePerturb=(crest1+crest2)*0.22;
          fineRippleVis=(crest1*0.12 + crest2*0.075)*smoothstep(4.8, 0.2, er);
        }

        // Fine broken horizontal winter lake ripples (softer & darker with distance toward bottom)
        float distBlur=smoothstep(0.0, 6.5, max(0.0, z));
        float n1=vnoise(vec2(x*1.5+clock*.10+ripplePerturb*2.0, z*10.5-clock*.28));
        float n2=vnoise(vec2(x*3.8-clock*.14, z*26.0+clock*.44+ripplePerturb*5.0));
        float n3=vnoise(vec2(x*8.0+clock*.06, z*48.0-clock*.64));
        float wave=(n1-.5)*.85+(n2-.5)*.50+(n3-.5)*.22*(1.-0.55*distBlur);

        // Faster vertical attenuation so reflection melts softly & darkly toward the bottom of the screen
        float atten=exp(-r*.40)*smoothstep(-1.2,.32,z)*smoothstep(7.8, 1.1, z);
        float stretchX=abs(x+wave*.22);

        // Luminous emerald & warm champagne lake reflection harmonized with restored fairy-tale tree
        float treeRefl=atten*exp(-stretchX*(1.40+.15*max(0.,z)));
        float shimmerBand=smoothstep(.06,.54,wave+.16);
        vec3 c=vec3(.0014,.0085,.024)*atten*.68;
        c+=mix(vec3(.012,.125,.088),vec3(.068,.36,.24),shimmerBand)*treeRefl*(.18+.38*shimmerBand);

        // Subtle cyan-blue environmental Northern Lights reflection across quiet lake ripples
        float auroraFade=smoothstep(-2.4, 0.4, z)*smoothstep(9.5, 1.4, z)*exp(-abs(x)*0.16);
        float auroraDrift=vnoise(vec2(x*0.32+clock*0.038, z*1.8-clock*0.09));
        float auroraRipple=smoothstep(0.28, 0.84, n1*0.52 + n2*0.48);
        vec3 auroraReflCol=mix(vec3(0.008, 0.048, 0.068), vec3(0.016, 0.088, 0.076), auroraDrift);
        c+=auroraReflCol*auroraFade*auroraRipple*(0.16+0.14*auroraDrift)*auroraGain*(1.-0.45*distBlur);

        // Fine broken horizontal champagne-gold light streaks (#FFE09A)
        float goldMask=exp(-stretchX*1.95)*atten;
        float brokenStreak=smoothstep(0.54, 0.94, vnoise(vec2(x*3.2+wave*1.6, z*36.0-clock*.52)));
        float glintWave=pow(clamp(n2*0.58+n3*0.56, 0., 1.), 5.0);
        c+=vec3(.92,.68,.32)*goldMask*(.065+.18*shimmerBand+glintWave*.98+brokenStreak*.26)*(1.-0.32*distBlur);

        // Celebratory warm reflection during full gift & firework climax (10.0..15.8s)
        float release=smoothstep(10.0,10.6,time)*(1.-smoothstep(13.6,15.8,time));
        c+=release*vec3(.88,.54,.20)*exp(-r*r*.42)*(.26+.18*shimmerBand+glintWave*.55);

        // Ultra-delicate hairline water ripple highlight (8%-14% subtle winter moonlight/champagne glint)
        c+=vec3(.68,.62,.52)*fineRippleVis;

        // Subtle warm tree-response reflection when line 2 finishes
        if(responseGlow>0.001){
          float respWave=.5+.5*sin(z*15.-clock*2.8+wave*4.);
          c+=vec3(.86,.68,.40)*goldMask*responseGlow*(.20+.28*respWave);
        }

        // Rare ultra-subtle snowdrop micro-ripples
        for(int i=0;i<3;i++){
          float age=clock-snowDrops[i].z;
          if(age>0. && age<1.4){
            float dr=length(w-snowDrops[i].xy);
            float rad=.04+age*.38;
            float ring=exp(-pow((dr-rad)*22.,2.))*smoothstep(0.,.14,age)*(1.-smoothstep(.60,1.4,age));
            c+=vec3(.22,.34,.48)*ring*snowDrops[i].w*.09;
          }
        }

        gl_FragColor=vec4(c*visibleLight,1.0);
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(42, 42), L);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.22;
  parent.add(mesh);

  let dropIdx = 0;
  return (t, k, clock = t, responseGlow = 0, dropCoord = null, auroraGain = 0.7) => {
    mesh.visible = k < 0.42;
    L.uniforms.visibleLight.value = 1 - T.MathUtils.smoothstep(k, 0, 0.42);
    L.uniforms.time.value = t;
    L.uniforms.clock.value = clock;
    L.uniforms.responseGlow.value = responseGlow;
    L.uniforms.auroraGain.value = auroraGain;
    if (dropCoord) {
      L.uniforms.snowDrops.value[dropIdx].set(
        dropCoord.x,
        dropCoord.z,
        clock,
        dropCoord.strength ?? 0.6,
      );
      dropIdx = (dropIdx + 1) % 3;
    }
  };
}
