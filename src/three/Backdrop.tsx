import { useFrame } from '@react-three/fiber'
import { useMemo, type RefObject } from 'react'
import { type PerspectiveCamera, ShaderMaterial, Vector2, Vector3 } from 'three'
import { flowerOpen, type BloomClock } from './bloom'

/** Full-screen midnight gradient with slow rose haze; warms as the flower opens. */
export function Backdrop({ clock, halo }: { clock: RefObject<BloomClock>; halo: [number, number, number] }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uAspect: { value: new Vector2(1, 1) }, uCentre: { value: new Vector2(0.5, 0.63) }, uHalo: { value: new Vector3() } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv; uniform float uTime, uOpen; uniform vec2 uAspect, uCentre; uniform vec3 uHalo;
          float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
          float fbm(vec2 p){ return n(p)*.5 + n(p*2.1+3.)*.27 + n(p*4.3+9.)*.13; }
          void main(){
            vec2 p = (vUv - uCentre) * uAspect;
            float d = length(p);
            vec3 c = mix(vec3(0.017, 0.0035, 0.030), vec3(0.0045, 0.002, 0.014), smoothstep(0.1, 1.0, d));
            float haze = fbm(p * 1.7 + vec2(uTime * 0.012, -uTime * 0.018));
            float glow = exp(-d * d * mix(7.0, 2.6, uOpen));
            c += vec3(0.085, 0.006, 0.036) * glow * (0.55 + haze * 0.9) * mix(0.75, 1.0, uOpen);
            // A soft halo sits directly behind the bloom.
            c += uHalo * exp(-d * d * mix(26.0, 9.0, uOpen)) * mix(0.55, 0.6, uOpen);
            c += vec3(0.020, 0.005, 0.042) * smoothstep(0.35, 0.8, haze) * (1.0 - glow);
            c += (h(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.0025; // dither away banding
            gl_FragColor = vec4(max(c, 0.0), 1.0);
          }`,
      }),
    [],
  )
  useFrame(({ clock: { elapsedTime } }) => {
    material.uniforms.uTime.value = elapsedTime
    material.uniforms.uHalo.value.set(...halo)
    material.uniforms.uOpen.value = flowerOpen(clock.current.time)
  })
  // Read from the camera at draw time, so the halo stays behind the flower in wallpapers of any shape too.
  const follow = (_: unknown, __: unknown, camera: unknown) => {
    const { aspect, view } = camera as PerspectiveCamera
    material.uniforms.uAspect.value.set(Math.max(1, aspect), Math.max(1, 1 / aspect))
    if (view) material.uniforms.uCentre.value.set(0.5 - view.offsetX / view.fullWidth, 0.5 + view.offsetY / view.fullHeight)
  }
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false} onBeforeRender={follow}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}
