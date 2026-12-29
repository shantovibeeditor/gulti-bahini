// A small light baker: the same scene is drawn many times with the sun and sky light moved a little, and the pictures are averaged. That gives soft shadows and dark corners.
import * as T from 'three';
export { T };
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;
const KIND = {
  // Everything here changes colour, bumps and shine from the world position, so no picture files are needed.
  plaster: `h=fbm(q*.07)*1.+fbm(q*.6)*.28; float st=smoothstep(.45,.8,fbm(vec2(q.x*.11,q.y*.012)+3.)); float mold=smoothstep(.52,.75,fbm(q*.022+9.)); col*=.86+.28*fbm(q*.05); col=mix(col,col*vec3(.55,.52,.48),st*.6*side); col=mix(col,vec3(.33,.31,.28),mold*.38); float peel=smoothstep(.66,.7,fbm(q*.035+31.)); col=mix(col,vec3(.62,.57,.5)*(.8+.4*vn(q*.8)),peel*.7); h-=peel*.9; rough=.92;`,
  brick: `vec2 b=q/vec2(13.,5.4); float row=floor(b.y); b.x+=mod(row,2.)*.5; vec2 id=floor(b),f=fract(b); float m=smoothstep(.0,.07,f.x)*smoothstep(1.,.93,f.x)*smoothstep(.0,.16,f.y)*smoothstep(1.,.84,f.y); float r=h21(id); vec3 br=mix(vec3(.56,.22,.13),vec3(.72,.36,.22),r)*(.75+.5*fbm(q*.5)); br=mix(br,vec3(.3,.16,.13),step(.9,r)*.7); col=mix(vec3(.56,.52,.47)*(.8+.4*fbm(q*.6)),br*col,m); h=m*1.7+fbm(q*.9)*.6; rough=.95;`,
  concrete: `h=fbm(q*.3)*.4+smoothstep(.74,.8,vn(q*.35))*-.35; col*=.78+.42*fbm(q*.045); float st=smoothstep(.5,.8,fbm(vec2(q.x*.14,q.y*.016)+5.)); col=mix(col,col*.5,st*.65*side); col*=.93+.14*vn(q*1.3); rough=.95;`,
  roof: `h=fbm(q*.3)*.9; col*=.7+.55*fbm(q*.04); float pud=smoothstep(.56,.62,fbm(q*.022+4.)); col=mix(col,col*vec3(.52,.52,.55),pud*.8); rough=mix(.95,.32,pud); col=mix(col,vec3(.3,.36,.2),smoothstep(.6,.78,fbm(q*.06+20.))*.5);`,
  road: `h=(vn(q*1.6)*.35+fbm(q*.2)*.5); col*=.7+.5*fbm(q*.03); float pud=smoothstep(.6,.64,fbm(q*vec2(.012,.03)+8.)); col=mix(col,col*.45,pud); rough=mix(.95,.14,pud); h=mix(h,0.,pud); col=mix(col,vec3(.5,.42,.33),smoothstep(.55,.8,fbm(q*.05+2.))*.35);`,
  tin: `float w=sin(q.x*1.15); h=w*1.6; col*=.82+.3*fbm(q*.08); float ru=smoothstep(.5,.72,fbm(q*vec2(.06,.03)+7.)); col=mix(col,vec3(.42,.2,.1)*(.7+.6*vn(q*.6)),ru*.8); rough=mix(.45,.95,ru);`,
  shutter: `float w=fract(q.y/6.); h=smoothstep(0.,.3,w)*smoothstep(1.,.6,w)*2.2; col*=.75+.4*fbm(q*.06); col=mix(col,vec3(.4,.22,.13),smoothstep(.55,.75,fbm(q*.05+12.))*.7); rough=.6;`,
  metal: `h=fbm(q*.4)*.35; float ru=smoothstep(.55,.72,fbm(q*.09+7.)); col*=.85+.3*fbm(q*.1); col=mix(col,vec3(.4,.2,.1),ru*.65); rough=mix(.42,.95,ru);`,
  wood: `float g=fbm(vec2(q.x*.05,q.y*.9)); h=g*1.6; col*=.62+.75*g; rough=.85;`,
  bamboo: `h=0.; float k=fract(q.x/21.); float nd=smoothstep(.06,0.,abs(k-.5)); col*=.72+.5*fbm(vec2(q.x*.05,q.y*1.2)); col=mix(col,col*.45,nd); h=nd*1.6; rough=.62;`,
  plastic: `h=fbm(q*.2)*.12; col*=.86+.25*fbm(q*.05); col=mix(col,vec3(.5,.46,.4),smoothstep(.5,.8,fbm(q*.05+3.))*.3); rough=.42;`,
  cloth: `h=fbm(q*vec2(.28,.05))*2.2+vn(q*2.4)*.25; col*=.85+.25*fbm(q*.09); rough=1.;`,
  paint: `h=fbm(q*.4)*.2; col*=.9+.18*fbm(q*.06); col=mix(col,vec3(.33,.27,.22),smoothstep(.62,.8,fbm(q*.05+11.))*.5); rough=.55;`,
  leaf: `col*=.65+.7*vn(q*.4); rough=.7;`,
  rock: `float ly=fbm(vec2(q.x*.012,q.y*.05)+3.); h=fbm(q*.11)*2.6+fbm(vec2(q.x*.04,q.y*.32))*1.8; col=mix(col*.62,col*1.22,ly)*(.72+.5*fbm(q*.16)); col=mix(col,vec3(.16,.14,.12),smoothstep(.6,.72,fbm(vec2(q.x*.07,q.y*.03)+9.))*.45); float mo=smoothstep(.3,.7,wN.y+.75*(fbm(q*.045+5.)-.42)); col=mix(col,vec3(.24,.3,.07)*(.65+.8*vn(q*.7)),mo); h+=mo*vn(q*1.1)*1.6; rough=.95;`,
  moss: `h=fbm(q*.35)*2.4+vn(q*1.4)*.9; float dry=smoothstep(.42,.7,fbm(q*.017+3.)); col=mix(col,vec3(.5,.44,.1),dry*.5); col*=.72+.34*vn(q*.55)+.3*fbm(q*.05); rough=1.;`,
  blade: `float v=clamp(fbm(wP.xz*.02+3.)*1.5-.3,0.,1.); col=mix(col,vec3(.55,.47,.1),v*.45)*(.85+.4*h21(floor(wP.xz*.4))); rough=.9;`,
  soil: `h=fbm(q*.2)*2.2; col*=.55+.8*fbm(q*.07); col*=.8+.45*smoothstep(.35,.7,fbm(vec2(q.x*.006,q.y*.05)+5.)); float pb=smoothstep(.8,.84,vn(q*.16)); col=mix(col,vec3(.46,.41,.35)*(.7+.5*vn(q*.4)),pb*.55); h+=pb*1.6; rough=1.;`,
  path: `h=fbm(q*.3)*.8; col*=.8+.4*fbm(q*.08); rough=1.;`,
  tile: `h=vn(wP.xy*.9)*.3; col*=.62+.7*h21(floor(vec2(wP.x/7.,wP.y/6.)))*.75+.2*fbm(q*.06); col=mix(col,vec3(.2,.2,.08),smoothstep(.62,.8,fbm(q*.05+4.))*.5); rough=.85;`,
  river: `h=fbm(vec2(q.x*.05,q.y*.02))*1.4+vn(vec2(q.x*.22,q.y*.07))*.5; col=mix(col,vec3(.55,.75,.78),smoothstep(.62,.8,fbm(vec2(q.x*.05,q.y*.013)+4.))*.45); rough=.1;`,
  fall: `float st=fbm(vec2(q.x*.42,q.y*.018)); h=st*3.; col=mix(vec3(.24,.46,.55),vec3(.93,.97,1.),smoothstep(.3,.62,st)); rough=.35;`,
  snow: `h=fbm(q*.03)*7.+fbm(q*.13)*1.6; float sn=smoothstep(.28,.6,wN.y+.5*(fbm(q*.025)-.5)+(wP.y-snowY)*.0022); vec3 rk=mix(vec3(.25,.2,.17),vec3(.5,.43,.37),fbm(vec2(q.x*.02,q.y*.07))); vec3 gr=vec3(.16,.22,.06)*(.6+.8*fbm(q*.08)); rk=mix(rk,gr,smoothstep(snowY-60.,snowY-230.,wP.y+60.*fbm(q*.02))*smoothstep(.2,.55,wN.y+.2)); col=mix(rk,vec3(.93,.95,1.),sn*smoothstep(snowY-90.,snowY+40.,wP.y+90.*(fbm(q*.03)-.5))); rough=.9;`,
  frost: `h=fbm(q*.12)*2.2+vn(q*.9)*.3; col*=.9+.16*fbm(q*.05); rough=.95;`,
  ice: `float ly=fbm(vec2(q.x*.012,q.y*.06)+3.); h=fbm(q*.09)*2.2+fbm(vec2(q.x*.05,q.y*.3))*1.4; float cr=smoothstep(.011,.0,abs(fbm(q*.012+11.)-.47))*smoothstep(.4,.6,fbm(q*.01+2.)); col=mix(col*.66,col*1.22,ly)*(.76+.46*fbm(q*.14)); col=mix(col,vec3(.62,.84,1.),cr*.4); float sn=smoothstep(.28,.62,wN.y+.6*(fbm(q*.05+5.)-.45)); col=mix(col,vec3(.86,.92,1.)*(.88+.16*vn(q*.6)),sn); h+=sn*fbm(q*.3)*1.4; rough=mix(.3,.92,sn);`,
  icewall: `float ly=fbm(vec2(q.x*.01,q.y*.05)+3.); h=fbm(q*.07)*3.+fbm(vec2(q.x*.05,q.y*.22))*1.6; col=mix(col*.62,col*1.3,ly)*(.8+.4*fbm(q*.1)); col=mix(col,vec3(.5,.74,.95),smoothstep(.55,.8,wN.y+.5*(fbm(q*.05+5.)-.5))*.5); rough=.28;`,
  sand: `float ly=fbm(vec2(q.x*.008,q.y*.11)+3.); h=fbm(q*.16)*1.8+fbm(vec2(q.x*.02,q.y*.34))*2.2; col=mix(col*.66,col*1.2,ly)*(.76+.44*fbm(q*.13)); float up=smoothstep(.35,.7,wN.y+.5*(fbm(q*.04)-.45)); col=mix(col,vec3(.74,.5,.25)*(.84+.28*fbm(q*.1)),up); h=mix(h,sin(wP.x*.3+wP.z*.12+fbm(q*.05)*9.)*.8,up); rough=1.;`,
  block: `vec2 b=vec2(q.x/46.,q.y/20.); float rw=floor(b.y); b.x+=fract(rw*.5)+.3*h21(vec2(rw,3.)); vec2 f=abs(fract(b)-.5); float j=min(smoothstep(.5,.47,f.x),smoothstep(.5,.43,f.y)); float wear=fbm(q*.09+4.); col*=(.76+.42*h21(floor(b)))*(.72+.56*fbm(q*.17)); col=mix(col*.4,col,j); col=mix(col,col*.62,smoothstep(.56,.74,wear)*.7); h=j*2.4+fbm(q*.3)*1.6; rough=.95;`,
  plain: ``,
};
const memo = new Map();
export function mat(kind, color, o = {}) {
  const key = o.map ? null : kind + color + JSON.stringify(o); if (key && memo.has(key)) return memo.get(key);
  const { snowY, ...rest } = o, m = new T.MeshStandardMaterial({ color, roughness: .8, metalness: 0, side: T.DoubleSide, ...rest });
  m.customProgramCacheKey = () => kind + (o.map ? 'm' : '') + (snowY ?? '');
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; varying vec3 wN;').replace('#include <worldpos_vertex>', `vec4 wq=vec4(transformed,1.);vec3 wn=objectNormal;
#ifdef USE_INSTANCING
wq=instanceMatrix*wq; wn=mat3(instanceMatrix)*wn;
#endif
wq=modelMatrix*wq; wP=wq.xyz; wN=normalize(mat3(modelMatrix)*wn);
#include <worldpos_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP; varying vec3 wN;${NOISE} float gRough; float gH; const float snowY=${(snowY ?? 0).toFixed(1)};
vec3 bumped(vec3 n,vec3 vp,float hh){vec3 sx=dFdx(vp),sy=dFdy(vp);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(hh)*r1+dFdy(hh)*r2);return normalize(abs(d)*n-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{vec3 an=abs(wN); float side=an.y>.6?0.:1.; vec2 q=an.y>.6?wP.xz:(an.z>an.x?wP.xy:wP.zy+vec2(71.,0.)); float h=0.,rough=${(o.roughness ?? .8).toFixed(3)}; vec3 col=diffuseColor.rgb; ${KIND[kind]} diffuseColor.rgb=col; gRough=rough; gH=h;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumped(normal,-vViewPosition,gH);');
  };
  if (key) memo.set(key, m); return m;
}
export const lin = c => new T.Color(c);

/** Oblique camera: fronts at z=0 land exactly on the game rectangles, tops lean back and stay visible. */
export function bakeScene(scene, { x, y, w, h, scale, lean = .3, sun = 40, sky = 140, grade = [.93, .035], sunDir = [-.55, .8, .62], sunCol = '#ffd9a0', sunPow = 2.9, skyCol = '#9fc0e6', skyPow = 1.75, bounce = '#c79a78', bouncePow = .55, shadow = 4096, expo = 1, span = 1700, blur = 0, focus = -40 }) {
  const W = Math.round(w * scale), H = Math.round(h * scale), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const gl = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false }); gl.setPixelRatio(1); gl.setSize(W, H, false); gl.setClearColor(0, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.NoToneMapping; gl.outputColorSpace = T.LinearSRGBColorSpace;
  const o = { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: true }, one = new T.WebGLRenderTarget(W, H, o), sum = new T.WebGLRenderTarget(W, H, { type: T.FloatType, format: T.RGBAFormat, depthBuffer: false });
  const cz = 1200, cam = new T.OrthographicCamera(0, 1, 1, 0, 1, 6000); cam.position.set(0, 0, cz); cam.updateMatrixWorld();
  const setCam = (jx, jy, lx = 0, ly = 0) => { cam.projectionMatrix.makeOrthographic(x + jx, x + w + jx, -y + jy, -(y + h) + jy, 1, 6000); const s = new T.Matrix4().set(1, 0, lx, lx * (cz - focus), 0, 1, -lean + ly, -lean * cz + ly * (cz - focus), 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.multiply(s); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
  scene.traverse(m => { if (m.isMesh) { m.castShadow = m.userData.cast !== false; m.receiveShadow = true; m.frustumCulled = false; } });
  const li = new T.DirectionalLight(0xffffff, 1); li.castShadow = true; li.shadow.mapSize.set(shadow, shadow); li.shadow.bias = -.0006; li.shadow.normalBias = 1.2; const sc = li.shadow.camera; Object.assign(sc, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 9000 }); sc.updateProjectionMatrix();
  const mid = new T.Vector3(x + w / 2, -(y + h / 2), -100); li.target.position.copy(mid); scene.add(li, li.target); li.target.updateMatrixWorld();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { t: { value: one.texture }, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float k;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(min(c.rgb,vec3(6.))*k,c.a*k);}', blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true })), qs = new T.Scene(), qc = new T.Camera(); qs.add(quad); quad.frustumCulled = false;
  gl.setRenderTarget(sum); gl.clear(); gl.autoClear = false;
  const n = sun + sky, sd = new T.Vector3(...sunDir).normalize(), g = 2.399963, d = new T.Vector3(), r2 = i => [(.5 + i * .7548776662) % 1 - .5, (.5 + i * .5698402910) % 1 - .5];
  for (let i = 0; i < n; i++) {
    const [jx, jy] = r2(i), la = i * 1.7, lr = Math.sqrt((i * .618034 + .3) % 1) * blur; setCam(jx / scale, jy / scale, Math.cos(la) * lr, Math.sin(la) * lr);
    if (i < sun) { const r = Math.sqrt((i + .5) / sun) * .035, a = i * g; d.copy(sd).add(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 1.7) * r)).normalize(); li.color.set(sunCol); li.intensity = sunPow * n / sun; }
    else { const j = i - sun, low = j % 5 === 4, k = (j + .5) / sky, yy = low ? -(.15 + .8 * k) : 1 - .97 * k, a = j * g, q = Math.sqrt(1 - yy * yy); d.set(Math.cos(a) * q, yy, Math.abs(Math.sin(a)) * q * .85 + Math.sin(a) * q * .15).normalize(); li.color.set(low ? bounce : skyCol).lerp(new T.Color('#ffe6c4'), low ? 0 : Math.max(0, d.dot(sd)) * .55); li.intensity = (low ? bouncePow * 5 : skyPow * 1.25) * n / sky * (low ? 1 : .55 + .9 * Math.max(0, yy)) * 2; }
    li.position.copy(mid).addScaledVector(d, 4000); li.updateMatrixWorld();
    gl.setRenderTarget(one); gl.clear(); gl.render(scene, cam); quad.material.uniforms.k.value = 1 / n; gl.setRenderTarget(sum); gl.render(qs, qc);
  }
  quad.material = new T.ShaderMaterial({ uniforms: { t: { value: sum.texture }, e: { value: expo } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', blending: T.NoBlending, depthTest: false, fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float e;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec4 c=texture2D(t,u);vec3 l=c.rgb/max(c.a,1e-4)*e;l=aces(l*.82);l=pow(l,vec3(1./2.2));float g=dot(l,vec3(.3,.59,.11));l=mix(vec3(g),l,${grade[0].toFixed(3)});l=mix(l,vec3(.93,.8,.68),${grade[1].toFixed(3)});gl_FragColor=vec4(l,c.a);}` });
  gl.setRenderTarget(null); gl.clear(); gl.render(qs, qc); scene.remove(li, li.target);
  const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(cv, 0, 0); one.dispose(); sum.dispose(); gl.dispose(); gl.forceContextLoss(); return out;
}
