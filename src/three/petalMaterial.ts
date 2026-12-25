import type { FlowerId } from '../flowers'
import { Color, DataTexture, DoubleSide, MeshPhysicalMaterial, RGFormat, Vector3 } from 'three'

const blank = new DataTexture(new Uint8Array([0, 0]), 1, 1, RGFormat)
blank.needsUpdate = true

export interface PetalUniforms {
  uText: { value: DataTexture }
  uReveal: { value: number }
  uGlow: { value: number }
  uTime: { value: number }
  uLight: { value: Vector3 }
  uSeed: { value: number }
}

interface Skin {
  sheen: string
  /** GLSL that sets `c` (pigment), `margin`, and the letter colours. */
  pigment: string
  /** Linear RGB of the light passing through, the glow inside the bud, and the reveal's bright edge. */
  through: string
  glow: string
  edge: string
}

/**
 * Physically based petal with procedural pigment, veins, nectary and papillae.
 * Multilingual type is inlaid from a texture and the petal glows softly when lit from behind.
 */
export function createPetalMaterial(flower: FlowerId, seed: number) {
  const skin = SKINS[flower]
  const uniforms: PetalUniforms = {
    uText: { value: blank },
    uReveal: { value: 0 },
    uGlow: { value: 1 },
    uTime: { value: 0 },
    uLight: { value: new Vector3(0, 1, 0) },
    uSeed: { value: seed },
  }
  const material = new MeshPhysicalMaterial({
    side: DoubleSide,
    roughness: 0.52,
    sheen: 0.35,
    sheenRoughness: 0.45,
    sheenColor: new Color(skin.sheen),
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
    envMapIntensity: 0.5,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSt;\nvarying vec2 vSt;\nvarying vec2 vPetalUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = aSt;\nvPetalUv = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEADER}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PIGMENT.replace('/*SKIN*/', skin.pigment)}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LIGHT.replace('/*THROUGH*/', skin.through).replace('/*GLOW*/', skin.glow).replace('/*EDGE*/', skin.edge)}`)
  }
  material.customProgramCacheKey = () => `petal-${flower}`
  return { material, uniforms }
}

const SKINS: Record<FlowerId, Skin> = {
  lily: {
    sheen: '#ff9ecb', through: 'vec3(1.0, 0.45, 0.6)', glow: 'vec3(1.0, 0.16, 0.42)', edge: 'vec3(1.0, 0.45, 0.55)',
    pigment: /* glsl */ `
  vec3 deep  = vec3(0.46, 0.003, 0.12);
  vec3 rose  = vec3(0.74, 0.022, 0.20);
  vec3 blush = vec3(0.93, 0.17, 0.36);
  vec3 cream = vec3(1.00, 0.62, 0.70);

  // Stargazer colouring: saturated along the midrib, paling to an almost white margin.
  margin = smoothstep(0.55, 1.05, e + (n - 0.5) * 0.24 + smoothstep(0.75, 1.0, t) * 0.18);
  c = mix(deep, rose, smoothstep(0.0, 0.42, e + t * 0.22 + (n - 0.5) * 0.2));
  c = mix(c, blush, smoothstep(0.18, 0.85, e * 0.9 + (n - 0.5) * 0.25));
  c = mix(c, cream, margin * 0.8);
  c = mix(c, blush, smoothstep(0.0, 0.3, 0.3 - t) * 0.5);

  // Fine longitudinal veins with branching jitter.
  float lane = s * (15.0 + 4.0 * t) + vnoise(vec2(s * 5.0, t * 14.0)) * 0.9;
  float vein = pow(1.0 - abs(fract(lane) - 0.5) * 2.0, 7.0);
  float fineLane = s * 46.0 + vnoise(vec2(s * 9.0, t * 26.0)) * 1.4;
  float fine = pow(1.0 - abs(fract(fineLane) - 0.5) * 2.0, 4.0);
  c *= 1.0 - (vein * 0.2 + fine * 0.07) * smoothstep(0.0, 0.2, t);
  c *= 1.0 - 0.32 * exp(-s * s / 0.0035) * smoothstep(0.02, 0.2, t) * (1.0 - t * 0.7);

  // Star-shaped green-gold nectary in the throat.
  float nectary = exp(-s * s / 0.05) * (1.0 - smoothstep(0.1, 0.34, t));
  c = mix(c, vec3(0.62, 0.72, 0.16), nectary * 0.85 * face);

  // Raised crimson freckles (papillae).
  vec2 g = vec2(vPetalUv.x * 26.0, t * 62.0);
  vec2 id = floor(g);
  vec2 o = vec2(h21(id + uSeed), h21(id + 7.7 + uSeed)) * 0.5 + 0.25;
  float d = length((fract(g) - o) * vec2(1.0, 0.85));
  float zone = smoothstep(0.12, 0.2, t) * (1.0 - smoothstep(0.36, 0.56, t)) * (1.0 - smoothstep(0.35, 0.8, e));
  float freckle = (1.0 - smoothstep(0.12, 0.2, d)) * step(1.0 - zone * 0.62, h21(id + 3.3 + uSeed)) * face;
  c = mix(c, vec3(0.34, 0.0, 0.07), freckle * 0.8);

  // The outside of the petal is paler, with a green keel.
  vec3 back = mix(c, vec3(0.98, 0.56, 0.67), 0.6);
  back = mix(back, vec3(0.50, 0.60, 0.26), exp(-s * s / 0.012) * (0.55 - 0.35 * t));
  c = mix(back, c, face);`,
  },
  lotus: {
    sheen: '#ffb3cc', through: 'vec3(1.0, 0.5, 0.6)', glow: 'vec3(1.0, 0.2, 0.42)', edge: 'vec3(1.0, 0.55, 0.6)',
    pigment: /* glsl */ `
  // Cream at the heart, deepening through blush to a rose tip.
  float climb = t + (n - 0.5) * 0.22 + e * 0.12;
  vec3 cream = vec3(1.00, 0.74, 0.60), blush = vec3(0.95, 0.30, 0.46), rose = vec3(0.74, 0.035, 0.24);
  c = mix(cream, blush, smoothstep(0.08, 0.5, climb));
  c = mix(c, rose, smoothstep(0.42, 0.98, climb));
  float lane = s * (11.0 + 3.0 * t) + vnoise(vec2(s * 5.0, t * 14.0)) * 0.9;
  float vein = pow(1.0 - abs(fract(lane) - 0.5) * 2.0, 7.0);
  float fineLane = s * 40.0 + vnoise(vec2(s * 9.0, t * 26.0)) * 1.4;
  float fine = pow(1.0 - abs(fract(fineLane) - 0.5) * 2.0, 4.0);
  c = mix(c, vec3(0.70, 0.04, 0.24), (vein * 0.42 + fine * 0.12) * smoothstep(0.05, 0.3, t));
  c = mix(c, vec3(0.86, 0.78, 0.22), (1.0 - smoothstep(0.0, 0.16, t)) * 0.7);
  vec3 back = mix(c, vec3(0.90, 0.16, 0.36), 0.35);
  c = mix(back, c, face);
  margin = 1.0 - smoothstep(0.18, 0.5, climb);
  onPale = vec3(0.70, 0.03, 0.22);`,
  },
  sunflower: {
    sheen: '#ffb020', through: 'vec3(1.0, 0.8, 0.08)', glow: 'vec3(0.9, 0.42, 0.0)', edge: 'vec3(1.0, 0.72, 0.1)',
    pigment: /* glsl */ `
  // Burnt amber where the ray meets the disc, opening into gold.
  vec3 ember = vec3(0.42, 0.055, 0.003), amber = vec3(0.78, 0.27, 0.0), honey = vec3(0.92, 0.53, 0.0);
  c = mix(ember, amber, smoothstep(0.0, 0.3, t + (n - 0.5) * 0.14));
  c = mix(c, honey, smoothstep(0.22, 0.85, t + e * 0.25 + (n - 0.5) * 0.2));
  float lane = s * 5.0 + vnoise(vec2(s * 5.0, t * 14.0)) * 0.9;
  float vein = pow(1.0 - abs(fract(lane) - 0.5) * 2.0, 7.0);
  float fineLane = s * 40.0 + vnoise(vec2(s * 9.0, t * 26.0)) * 1.4;
  float fine = pow(1.0 - abs(fract(fineLane) - 0.5) * 2.0, 4.0);
  // Two deep pleats run the length of every ray.
  c *= 1.0 - (vein * 0.24 + fine * 0.08);
  c *= 1.0 - 0.3 * exp(-pow((e - 0.4) / 0.07, 2.0)) * (1.0 - t * 0.6);
  c = mix(mix(c, vec3(0.90, 0.42, 0.02), 0.4), c, face);
  gold = vec3(1.0, 0.52, 0.03); pale = vec3(1.0, 0.70, 0.10); white = vec3(1.0, 0.87, 0.40);`,
  },
}

const HEADER = /* glsl */ `
uniform sampler2D uText;
uniform float uReveal, uGlow, uTime, uSeed;
uniform vec3 uLight;
varying vec2 vSt;
varying vec2 vPetalUv;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + 1.0), f.x), f.y);
}
vec3 petalPigment; float ink; vec3 inkColor; float revealEdge;
`

const PIGMENT = /* glsl */ `
{
  float s = vSt.x, t = vSt.y, e = abs(s);
  float face = gl_FrontFacing ? 1.0 : 0.0;
  float n = vnoise(vec2(s * 3.0 + uSeed * 7.0, t * 6.0));

  float margin = 0.0;
  vec3 c;
  vec3 gold = vec3(1.0, 0.62, 0.44), white = vec3(1.0, 0.95, 0.94), pale = vec3(1.0, 0.75, 0.82);
  vec3 onPale = vec3(0.80, 0.07, 0.29);
/*SKIN*/

  // Inlaid type. The back face flips U so words are never mirrored.
  vec2 uvT = vec2(mix(1.0 - vPetalUv.x, vPetalUv.x, face), vPetalUv.y);
  vec2 texel = texture2D(uText, uvT).rg;
  float up = texture2D(uText, uvT + vec2(0.0012, -0.0005)).r;
  float front = uReveal * 1.3 - 0.15;
  float shown = smoothstep(front, front - 0.14, t + (n - 0.5) * 0.08);
  revealEdge = exp(-pow((t - front) / 0.07, 2.0)) * smoothstep(0.0, 0.05, uReveal) * (1.0 - smoothstep(0.9, 1.0, uReveal));
  ink = clamp(texel.r * 1.5, 0.0, 1.0) * shown * mix(0.5, 1.0, face);
  float tint = texel.g / max(texel.r, 0.004);
  inkColor = tint < 0.5 ? mix(gold, pale, tint * 2.0) : mix(pale, white, tint * 2.0 - 1.0);
  // On the pale margin, letters turn deep rose so they stay visible.
  inkColor = mix(inkColor, onPale, smoothstep(0.72, 0.95, margin) * 0.8 * face);
  petalPigment = c;
  c = mix(c, inkColor, ink * 0.96);
  c += (texel.r - up) * shown * 0.12; // slight emboss
  diffuseColor.rgb = c;
}
`

const LIGHT = /* glsl */ `
{
  vec3 N = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  // Light passing through thin tissue.
  float through = max(dot(-N, uLight), 0.0);
  float veil = 1.0 - ink * 0.5;
  totalEmissiveRadiance += petalPigment * /*THROUGH*/ * through * 0.42 * veil;
  // Petals bounce light between themselves, so shadows stay rosy instead of grey.
  totalEmissiveRadiance += petalPigment * 0.085;
  // The bud is lit from within.
  float rim = pow(1.0 - abs(dot(N, normalize(vViewPosition))), 1.6);
  totalEmissiveRadiance += /*GLOW*/ * uGlow * (0.16 + rim * 0.95) * (0.85 + 0.15 * sin(uTime * 1.4));
  // Letters shimmer, and flare as the reveal passes over them.
  float shimmer = 0.16 + 0.12 * sin(uTime * 0.9 + vSt.y * 9.0 + uSeed * 5.0);
  totalEmissiveRadiance += inkColor * ink * (shimmer + revealEdge * 2.2);
  totalEmissiveRadiance += /*EDGE*/ * revealEdge * 0.16;
}
`
