import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Restored FULL ORIGINAL Gift Explosion (360 boxes + 190 balls = 550 gifts!)
// powered by our 2-Draw-Call 100% GPU Vertex Shader InstancedMesh (0 CPU matrix work!).
function bakePart(rawGeo, x, y, z, sx, sy, sz, rz, partId) {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  const m = new T.Matrix4().compose(
    new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(new T.Euler(0, 0, rz)),
    new T.Vector3(sx, sy, sz),
  );
  g.applyMatrix4(m);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (g.attributes.uv) g.deleteAttribute("uv");
  const n = g.attributes.position.count;
  g.setAttribute("aPart", new T.BufferAttribute(new Float32Array(n).fill(partId), 1));
  return g;
}

export function gifts(scene) {
  // Exact original counts from original gifts.js lines 4-5!
  const MAX_BOXES = 360;
  const MAX_BALLS = 190;
  let seed = 391;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const bowLoop = new T.TorusGeometry(0.155, 0.036, 5, 10);
  const knotGeo = new T.OctahedronGeometry(0.1, 0);

  const boxParts = [
    bakePart(unitBox, 0, -0.075, 0, 1.0, 0.77, 1.0, 0, 0),
    bakePart(unitBox, 0, 0.405, 0, 1.06, 0.21, 1.06, 0, 0),
    bakePart(unitBox, 0, 0.03, 0, 0.125, 0.99, 1.07, 0, 1),
    bakePart(unitBox, 0, 0.03, 0, 1.07, 0.99, 0.125, 0, 1),
    bakePart(bowLoop, -0.155, 0.62, 0, 1.12, 0.54, 1.5, -0.43, 1),
    bakePart(bowLoop, 0.155, 0.62, 0, 1.12, 0.54, 1.5, 0.43, 1),
    bakePart(knotGeo, 0, 0.58, 0, 1.0, 0.9, 1.0, 0, 1),
  ];
  const mergedBoxGeo = mergeGeometries(boxParts, false);
  boxParts.forEach((g) => g.dispose());

  const unitSphere = new T.SphereGeometry(0.5, 10, 7);
  const ballParts = [
    bakePart(unitSphere, 0, 0, 0, 1, 1, 1, 0, 0),
    bakePart(unitBox, 0, 0.51, 0, 0.23, 0.14, 0.23, 0, 1),
  ];
  const mergedBallGeo = mergeGeometries(ballParts, false);
  ballParts.forEach((g) => g.dispose());
  unitBox.dispose();
  bowLoop.dispose();
  knotGeo.dispose();
  unitSphere.dispose();

  const uniforms = {
    uTime: { value: 0 },
    uAspect: { value: 1.77 },
  };

  function createInstanced(geo, count, isBall) {
    const p0 = new Float32Array(count * 4);
    const p1 = new Float32Array(count * 4);
    const bodyCol = new Float32Array(count * 3);
    const ribCol = new Float32Array(count * 3);

    // Exact original festive colors from original gifts.js lines 99-102
    const boxPalette = [0xd5122e, 0x008869, 0xac071e, 0x137b9a, 0xbcdff7];
    const ballPalette = [0xffb529, 0xc80919, 0xffd56d, 0x098cb9, 0xeefaff];
    const tmpCol = new T.Color();

    for (let i = 0; i < count; i++) {
      const lon = rand() * 6.283185;
      const h = rand() * 2 - 1;
      const r = 0.2 + 0.91 * Math.sqrt(rand());
      const rate = 0.32 + 0.25 * rand();
      const size = isBall
        ? 0.046 + 0.119 * rand() ** 3
        : 0.067 + 0.121 * rand() ** 4;

      p0.set([lon, h, r, rate], i * 4);
      p1.set([size, isBall ? 1 : 0, 0, 0], i * 4);

      tmpCol.setHex((isBall ? ballPalette : boxPalette)[i % 5]);
      bodyCol.set([tmpCol.r, tmpCol.g, tmpCol.b], i * 3);
      tmpCol.setHex(i % 5 === 4 ? 0x315394 : i % 3 ? 0xffdc89 : 0xfff4d5);
      ribCol.set([tmpCol.r, tmpCol.g, tmpCol.b], i * 3);
    }

    geo.setAttribute("aParam0", new T.InstancedBufferAttribute(p0, 4));
    geo.setAttribute("aParam1", new T.InstancedBufferAttribute(p1, 4));
    geo.setAttribute("aBodyCol", new T.InstancedBufferAttribute(bodyCol, 3));
    geo.setAttribute("aRibbonCol", new T.InstancedBufferAttribute(ribCol, 3));

    const mat = new T.ShaderMaterial({
      uniforms,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      vertexShader: `
        attribute float aPart;
        attribute vec4 aParam0, aParam1;
        attribute vec3 aBodyCol, aRibbonCol;
        uniform float uTime, uAspect;
        varying vec3 vColor;

        mat3 rotXYZ(vec3 e){
          float cx=cos(e.x), sx=sin(e.x);
          float cy=cos(e.y), sy=sin(e.y);
          float cz=cos(e.z), sz=sin(e.z);
          return mat3(
            cy*cz, cz*sx*sy-cx*sz, cx*cz*sy+sx*sz,
            cy*sz, cx*cz+sx*sy*sz, cx*sy*sz-cz*sx,
            -sy,   cy*sx,          cx*cy
          );
        }

        void main(){
          float lon=aParam0.x, h=aParam0.y, r=aParam0.z, rate=aParam0.w;
          float size=aParam1.x, isBall=aParam1.y;

          // Exact original dynamic burst trajectory aligned to 10.0..15.8s chapter
          float u=uTime - 0.065*r*abs(h);
          float back=smoothstep(13.45, 15.75, u);
          float k=(1.-pow(1.-clamp((u-10.0)/(0.24+0.50*r), 0., 1.), 3.0))*(1.-back);

          float a=lon + (u-10.0)*rate + back*1.45;
          float d=sqrt(max(0.01, 1.-0.58*h*h))*r;
          float x=cos(a)*d*(0.6+k*4.58)*min(1.0, uAspect*0.7);
          float z=sin(a)*d*(0.55+3.95*k);
          float y=2.62 + h*(2.18+1.24*k) + 0.33*k*sin(a+lon+uTime*0.48);

          float edge=smoothstep(-0.22, 0.2, abs(x)-0.36*(5.45-y));
          float scale=size
            *(isBall>0.5 ? 1.0 : 1.0+0.15*smoothstep(2.55, 4.48, z))
            *smoothstep(0.03, 0.62, k)
            *(0.42+0.65*r)
            *(0.88+0.12*edge);

          if(scale < 0.002){
            gl_Position=vec4(2.,2.,2.,1.);
            vColor=vec3(0.);
            return;
          }

          mat3 R=rotXYZ(vec3(
            0.34*sin(a),
            lon+uTime*0.36,
            0.41*sin(a*1.56+lon)
          ));

          vec3 worldPos=vec3(x,y,z) + R*(position*scale);
          vec3 N=normalize(R*normal);
          vec4 mv=viewMatrix*vec4(worldPos, 1.0);
          gl_Position=projectionMatrix*mv;

          // Radiant festive multi-light shading matching original gifts.js lighting rig
          vec3 V=normalize(cameraPosition - worldPos);
          vec3 L1=normalize(vec3(-4., 6., 4.));
          vec3 L2=normalize(vec3(2., 3., -3.));
          vec3 L3=normalize(vec3(3., 0., 4.));
          float diff1=max(dot(N, L1), 0.);
          float diff2=max(dot(N, L2), 0.);
          float diff3=max(dot(N, L3), 0.);
          vec3 H1=normalize(L1+V);
          float spec=pow(max(dot(N, H1), 0.), 42.)*(aPart>0.5 ? 0.92 : isBall>0.5 ? 0.78 : 0.38);

          vec3 base=mix(aBodyCol, aRibbonCol, aPart);
          float depthShade=0.37+0.62*smoothstep(-3.0, 2.0, z);
          vec3 lit=base*(vec3(0.32,0.34,0.42) + vec3(1.18,1.02,0.82)*diff1 + vec3(0.58,0.86,1.0)*diff2*0.75 + vec3(0.95,0.84,0.66)*diff3*0.45);
          lit+=vec3(1.0,0.94,0.80)*spec;
          vColor=lit*depthShade;
        }`,
      fragmentShader: `
        varying vec3 vColor;
        void main(){
          gl_FragColor=vec4(vColor, 1.0);
        }`,
    });

    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    const idMat = new T.Matrix4();
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, idMat);
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  }

  const boxMesh = createInstanced(mergedBoxGeo, MAX_BOXES, false);
  const ballMesh = createInstanced(mergedBallGeo, MAX_BALLS, true);
  boxMesh.visible = false;
  ballMesh.visible = false;

  return (t, aspect, giftRatio = 1) => {
    const show = t > 9.85 && t < 16.0;
    boxMesh.visible = show;
    ballMesh.visible = show;
    if (!show) return;
    uniforms.uTime.value = t;
    uniforms.uAspect.value = aspect;
    boxMesh.count = Math.max(120, Math.floor(MAX_BOXES * giftRatio));
    ballMesh.count = Math.max(64, Math.floor(MAX_BALLS * giftRatio));
  };
}
