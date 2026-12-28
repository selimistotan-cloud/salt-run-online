// PBR materials. Every texture set is baked from noise at load; frost and snow settle on upward faces in the shader.
import * as T from 'three';
import { bake, fbm, noise, clamp, lerp, sstep } from './lib.js';
export const U = { time: { value: 0 }, wind: { value: .4 }, snowAmt: { value: 1 }, player: { value: new T.Vector3() } };

const NG = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;

export function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: U.time, uWind: U.wind, uP: U.player, rockMap: { value: o.rock || null } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;uniform float uT,uWind;uniform vec3 uP;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.wind ? `{
        vec3 wo=(modelMatrix*
        #ifdef USE_INSTANCING
          instanceMatrix*
        #endif
          vec4(0.,0.,0.,1.)).xyz;
        float k=position.y*position.y*${o.wind.toFixed(2)};
        float a=sin(uT*2.3+wo.x*.35+wo.z*.22)+.5*sin(uT*5.1+wo.x*1.3+position.x*4.);
        transformed.x+=k*(.45*uWind+a*(.12+.2*uWind));transformed.z+=k*a*.12;
        vec2 aw=wo.xz-uP.xz;float pd=length(aw);transformed.xz+=aw/max(pd,.1)*k*1.6*smoothstep(1.3,.2,pd);
      }`: ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 w=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        w=instanceMatrix*w;
      #endif
      vWP=(modelMatrix*w).xyz;}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;uniform float uT;uniform sampler2D rockMap;float gSnow=0.;${NG}`);
    if (o.terrain) f = f.replace('#include <map_fragment>', `
      vec3 gN=normalize(cross(dFdx(vWP),dFdy(vWP)));vec3 sN=inverseTransformDirection(normalize(vNormal),viewMatrix);
      float big=vn(vWP.xz*.045)*.6+vn(vWP.xz*.21)*.4, fine=vn(vWP.xz*1.7)*.6+vn(vWP.xz*6.)*.4;
      vec3 tri=pow(abs(sN),vec3(4.));tri/=tri.x+tri.y+tri.z;
      vec3 rk=(texture2D(rockMap,vWP.zy*.22).rgb*tri.x+texture2D(rockMap,vWP.xz*.22).rgb*tri.y+texture2D(rockMap,vWP.xy*.22).rgb*tri.z);
      rk*=.55+.45*texture2D(rockMap,vWP.xz*.031).rgb*1.6;
      gSnow=smoothstep(.70,.84,sN.y+(big-.5)*.34+(fine-.5)*.16);
      float wet=1.-smoothstep(.15,1.5,vWP.y+(fine-.5)*.9);
      float ice=smoothstep(.62,.70,vn(vWP.xz*.028+7.))*gSnow*(1.-wet);
      gSnow*=1.-wet*.9;
      vec3 sn=mix(vec3(.60,.70,.82),vec3(.90,.94,.98),big*.55+fine*.45);
      sn=mix(sn,vec3(.28,.50,.60)*(.75+.5*fine),ice*.8);
      diffuseColor.rgb=mix(rk*(1.-.45*wet),sn,gSnow);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(.92-.55*wet,mix(.78,.16,ice),gSnow);`)
      .replace('#include <normal_fragment_maps>', `vec3 nn0=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(nn0,normal,mix(1.6,1.-.75*ice,gSnow)));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {float dd=length(vViewPosition);vec2 c=vWP.xz*34.;vec2 ci=floor(c);float r=h21(ci);vec2 cf=fract(c)-.5;
      float tw=pow(max(0.,sin(r*400.+dot(normalize(vViewPosition),vec3(41.,67.,53.))*1.7)),26.);
      gSp=step(.90,r)*tw*smoothstep(.3,.05,length(cf))*gSnow*smoothstep(22.,3.,dd);}`)
      .replace('#include <opaque_fragment>', `outgoingLight+=gSp*(reflectedLight.directDiffuse*9.);
      #include <opaque_fragment>`).replace('float gSnow=0.;', 'float gSnow=0.,gSp=0.;');
    else if (o.snow) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      {vec3 sN=inverseTransformDirection(normalize(vNormal),viewMatrix);
      float n=vn(vWP.xz*3.1+vWP.y*2.)*.6+vn(vWP.xz*13.+vWP.y*9.)*.4;
      gSnow=smoothstep(.55,.8,sN.y+(n-.5)*.55)*${o.snow.toFixed(2)};
      float fr=smoothstep(.45,.9,n+sN.y*.25)*.22*${o.snow.toFixed(2)};
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.86,.95)*(.75+.35*n),max(gSnow,fr));}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.8,gSnow);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor*=1.-gSnow;`);
    if (o.back) f = f.replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*reflectedLight.directDiffuse*${o.back.toFixed(2)};
      #include <opaque_fragment>`);
    if (o.ice) f = f.replace('#include <opaque_fragment>', `{vec3 V=normalize(vViewPosition);float fr=pow(1.-abs(dot(V,normal)),2.5);
      float cr=smoothstep(.06,.0,abs(vn(vWP.xy*1.3+vWP.z*.9)-.5))*.5+smoothstep(.04,.0,abs(vn(vWP.zy*2.9)-.5))*.3;
      float dl=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.4));
      outgoingLight+=vec3(.10,.42,.55)*(fr*.9+cr)*(dl+.03);}
      #include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => JSON.stringify({ ...o, rock: !!o.rock });
  return m;
}

export function makeMaterials(tick) {
  const S = 256, M = {}, std = (t, p = {}, o = { snow: 1 }) => patch(new T.MeshStandardMaterial({ ...t, ...p }), o);
  const snow = bake(S, (u, v) => { const h = fbm(u * 6, v * 14, 4, 0 || 2 * 7, 3) * .7 + fbm(u * 28, v * 28, 2, 28, 9) * .3; return [h, 1, 1, 1, .8]; }, .9, 0); tick();
  const rock = bake(512, (u, v) => {
    const w = fbm(u * 4, v * 4, 3, 4, 5), a = 1 - Math.abs(fbm(u * 6 + w * 0, v * 6, 5, 6, 11) * 2 - 1), l = noise(u * 5, v * 24, 0 || 120, 4), cr = clamp(Math.abs(fbm(u * 8, v * 8, 4, 8, 21) - .5) * 16);
    const h = clamp(a * .55 + l * .2 + fbm(u * 32, v * 32, 2, 32, 2) * .25) * lerp(.35, 1, cr), c = .16 + h * .26 + w * .08; return [h, c * 1.02, c * .97, c * .95, .9];
  }, 1.7); tick();
  // bark: long plates split by deep furrows
  const bark = bake(512, (u, v) => {
    const wx = u * 12 + (fbm(u * 6, v * 6, 3, 6, 31) - .5) * 2.2, f = Math.abs((wx % 1 + 1) % 1 - .5) * 2, cross = noise(Math.floor(wx) * 3.7, v * 14, 0 || 14 * 40, 8);
    const pl = sstep(.06, .42, 1 - f) * lerp(.7, 1, sstep(.12, .3, Math.abs(cross - .5) * 2)), g = fbm(u * 48, v * 12, 3, 48, 4), h = clamp(pl * .75 + g * .25);
    const c = lerp(.07, .36, h) * (.75 + g * .5), li = sstep(.62, .75, fbm(u * 7, v * 7, 3, 7, 77)) * pl; return [h, lerp(c * 1.12, .34, li), lerp(c * .82, .38, li), lerp(c * .62, .30, li), .92];
  }, 2.6, .8); tick();
  // sawn end: growth rings, rays, drying cracks (uv is the whole disc)
  const end = bake(512, (u, v) => {
    const x = u - .47, y = v - .52, a = Math.atan2(y, x), r = Math.hypot(x, y) * (1 + .07 * (noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5) - .5) * 2) * 2;
    const rg = Math.pow(.5 + .5 * Math.sin(Math.pow(r, .85) * 88 + noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9) * 2), 1.6), ray = noise(a * 22 + 80, r * 3, 0, 3), k = Math.abs(noise(a * 2.6 + 40, 1.3, 0, 5) - .5), cr = sstep(.0, .035 / (.35 + r), k + .004), rim = sstep(.99, .9, r), pith = sstep(.0, .05, r);
    const h = clamp((.5 + rg * .32 + ray * .18) * lerp(.05, 1, cr) * lerp(.5, 1, pith)), heart = sstep(.62, .45, r), t = lerp(.42, .72, rg) * lerp(.6, 1.05, cr) * (.85 + ray * .25);
    return [h, t * lerp(.92, .74, heart) * lerp(.4, 1, rim), t * lerp(.72, .47, heart) * lerp(.35, 1, rim), t * lerp(.47, .27, heart) * lerp(.3, 1, rim), .82];
  }, 1.5, .5); tick();
  const wood = bake(512, (u, v) => {
    const pv = v * 5, id = Math.floor(pv), f = pv - id, gap = sstep(0, .05, f) * sstep(1, .95, f), g = fbm(u * 5 + id * 0, v * 60, 4, 0, id + 3), kn = noise(u * 6, pv * 1.4, 0, id), gr = .5 + .5 * Math.sin((v * 90 + kn * 3)), h = clamp(gap * (.45 + g * .4 + gr * .15)), c = (.20 + h * .26) * (.8 + noise(id * 3.3, 2) * .4); return [h, c * 1.1, c * .86, c * .64, .85];
  }, 1.8); tick();
  // painted corrugated cladding with chips and rust runs
  const clad = (r, g, b) => bake(512, (u, v) => {
    const w = .5 + .5 * Math.cos(u * Math.PI * 2 * 9), seam = sstep(0, .012, Math.abs(v - .5)) * sstep(0, .012, Math.min(v, 1 - v)), n = fbm(u * 10, v * 10, 5, 10, 14), run = fbm(u * 40, v * 2, 3, 0, 6) * noise(u * 9, v * 3, 9, 2), rust = Math.max(sstep(.63, .7, n), sstep(.42, .62, run) * .75), d = .82 + fbm(u * 4, v * 4, 3, 4, 40) * .3;
    const h = clamp(w * .8 + .1 - rust * .06) * lerp(.55, 1, seam); return [h, lerp(r * d, .24, rust), lerp(g * d, .11, rust), lerp(b * d, .05, rust), lerp(.5, .95, rust)];
  }, 1.1, .5);
  const red = clad(.62, .10, .06); tick(); const cream = clad(.62, .60, .53); tick();
  const met = bake(S, (u, v) => { const n = fbm(u * 8, v * 8, 5, 8, 8), s = noise(u * 3, v * 90, 0, 5), r = sstep(.58, .7, n), px = u * 4 % 1, py = v * 4 % 1, sm = sstep(0, .03, Math.min(px, 1 - px, py, 1 - py)), rv = 1 - sstep(.02, .035, Math.hypot(px - .1, py - .1)); const h = clamp((.6 + s * .1 - r * .2 + rv * .3) * lerp(.5, 1, sm)), c = .34 + s * .08; return [h, lerp(c, .26, r), lerp(c * 1.02, .13, r), lerp(c * 1.06, .07, r), lerp(.42, .92, r)]; }, 1.4); tick();
  const bone = bake(S, (u, v) => { const n = fbm(u * 10, v * 10, 5, 10, 3), p = sstep(.5, .3, fbm(u * 30, v * 30, 2, 30, 1)); const h = clamp(n * .8 + .2 - p * .4), c = .45 + h * .42; return [h, c, c * .92, c * .78, .75]; }, 1.5); tick();

  M.terrain = patch(new T.MeshStandardMaterial({ normalMap: snow.normalMap, normalScale: new T.Vector2(.9, .9) }), { terrain: 1, rock: rock.map });
  M.rock = std(rock); M.snowcap = std({ normalMap: snow.normalMap }, { color: 0xdfeaf5, roughness: .85 }, {});
  M.bark = std(bark, { normalScale: new T.Vector2(1.5, 1.5) }, { snow: .9 }); M.end = std(end, { normalScale: new T.Vector2(1.3, 1.3) }, {});
  M.barkDry = std(bark, { normalScale: new T.Vector2(1.5, 1.5) }, { snow: .22 }); M.stoneBark = std({ map: bark.map, normalMap: bark.normalMap, roughnessMap: bark.roughnessMap }, { color: 0xb9c0c4, normalScale: new T.Vector2(1.7, 1.7) });
  M.wood = std(wood); M.woodIn = std(wood, { color: 0xb9b0a2, normalScale: new T.Vector2(.4, .4) }, {}); M.plank = std(wood, { color: 0x9a938c }, { snow: .8 });
  M.red = std(red, { metalness: .15 }, { snow: .9 }); M.cream = std(cream, { metalness: .1 }); M.metal = std(met, { metalness: .75 }, { snow: .7 }); M.metalIn = std(met, { metalness: .7, color: 0x8a8480 }, {});
  M.dark = std(met, { color: 0x3a3d42, metalness: .4 }, { snow: .5 }); M.rubber = std({}, { color: 0x15171a, roughness: .9 }, { snow: .4 }); M.orange = std(met, { color: 0xff7a30, metalness: .1 }); M.cloth = std({ normalMap: snow.normalMap }, { color: 0x6d2a22, roughness: 1 }, {}); M.blanket = std({ normalMap: snow.normalMap }, { color: 0x2d4a55, roughness: 1 }, {});
  M.bone = std(bone, {}, { snow: .8 });
  M.ice = patch(new T.MeshStandardMaterial({ color: 0x9fd3e6, roughness: .14, metalness: .05, normalMap: snow.normalMap, normalScale: new T.Vector2(.5, .5) }), { ice: 1, snow: .85 });
  const em = (c, k) => { const m = new T.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: k }); m.userData.noShadow = 1; return m; };
  M.glowWarm = em(0xffa04a, 5); M.glowFlood = em(0xffd9a0, 9); M.glowRed = em(0xff2a14, 8); M.glowGreen = em(0x35ffb0, 3); M.glowFire = em(0xff5a14, 9); M.crystal = new T.MeshStandardMaterial({ color: 0x4fd8ff, emissive: 0x18a8e0, emissiveIntensity: 1.5, roughness: .1, normalMap: snow.normalMap }); M.glowGrow = em(0xe060ff, 3.5);
  M.glass = new T.MeshStandardMaterial({ color: 0xbfe6f2, roughness: .06, metalness: 0, transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide });
  M.leaf = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: T.DoubleSide }), { wind: .12, back: .5 });
  M.grass = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }), { wind: .9, back: .7 });
  M.feather = std({ normalMap: bark.normalMap }, { color: 0x0b0c10, roughness: .38, metalness: .25, side: T.DoubleSide }, {});
  M.hide = std({ normalMap: bark.normalMap }, { color: 0x121317, roughness: .5, metalness: .1 }, {});
  M.tex = { snow, bone, bark };
  return M;
}
