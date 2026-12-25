import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import { AdditiveBlending, BufferAttribute, DoubleSide, type Group, type Mesh, MeshStandardMaterial, Plane, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { flowerOpen, type BloomClock } from './bloom'
import { hash } from './petalGeometry'
import { SPECIES } from './species'
import type { StemPath } from './Stem'

/** Broad heart-shaped leaf with raised veins, pointing along +X. */
function heartLeaf() {
  const geometry = new PlaneGeometry(1, 1, 24, 18)
  const p = geometry.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) + 0.5
    const s = p.getY(i) * 2
    const width = 0.62 * Math.pow(Math.sin(Math.PI * Math.pow(t * 0.94 + 0.05, 0.62)), 0.85) * (1 - 0.25 * t)
    const lobe = -0.2 * s * s * (1 - t) * (1 - t)
    const vein = Math.sin((t * 1.2 - Math.abs(s) * 0.45) * 24) * 0.012 * (1 - Math.abs(s))
    p.setXYZ(i, t * 1.75 + lobe, -0.55 * t * t + Math.abs(s) * 0.16 * width + vein + Math.sin(t * 9 + s * 2) * 0.02, s * width)
  }
  geometry.computeVertexNormals()
  return geometry
}

const LEAVES = [[0.38, 0.35, 0.95], [0.5, 2.75, 1.1], [0.64, 5.7, 1.2], [0.76, 3.5, 1.25]]

export function SunflowerStem({ path }: { path: StemPath }) {
  const leaves = useRef<Group>(null)
  const point = useMemo(() => new Vector3(), [])
  const { leaf, leafMat, stemMat } = useMemo(
    () => ({
      leaf: heartLeaf(),
      leafMat: new MeshStandardMaterial({ color: '#40702f', roughness: 0.6, side: DoubleSide }),
      stemMat: new MeshStandardMaterial({ color: '#5d8538', roughness: 0.7 }),
    }),
    [],
  )
  useFrame(() => leaves.current!.children.forEach((child, i) => child.position.copy(path.at(LEAVES[i][0], point))))
  return (
    <>
      <mesh geometry={path.geometry} material={stemMat} castShadow receiveShadow frustumCulled={false} />
      <group ref={leaves}>
        {LEAVES.map(([, azimuth, scale], i) => (
          <mesh key={i} geometry={leaf} material={leafMat} rotation={[0, azimuth, 0.35]} scale={scale} castShadow receiveShadow />
        ))}
      </group>
    </>
  )
}

/** Round floating leaf with a notch, radiating veins and a gently upturned rim. */
function lilyPad() {
  const geometry = new PlaneGeometry(1, 1, 64, 10)
  const p = geometry.attributes.position as BufferAttribute
  const color = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * (Math.PI * 2 - 0.22) + 0.11
    const r = p.getY(i) + 0.5
    const vein = Math.pow(Math.abs(Math.cos(a * 9)), 14) * (1 - r * 0.5)
    const rim = Math.pow(r, 7) * (0.07 + 0.045 * Math.sin(a * 7))
    p.setXYZ(i, Math.cos(a) * r, rim + 0.02 + vein * 0.012, Math.sin(a) * r)
    color.set([0.05 + vein * 0.1 + r ** 8 * 0.16, 0.19 + vein * 0.2 - r ** 8 * 0.04, 0.12 + vein * 0.05], i * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(color, 3))
  geometry.computeVertexNormals()
  return geometry
}

const WATER = -1.55
// [x, z, radius, turn]
const PADS = [[-2.5, 0.5, 1.15, 0.4], [2.45, -0.5, 1.35, 2.5], [1.75, 1.75, 0.8, 4.1], [-1.5, -2.4, 1.2, 5.2], [-3.9, -1.9, 0.9, 1.3], [4.3, 1.1, 0.75, 3.4]]

/** Dark water with slow rings of light, and pads drifting around the lotus. */
export function Pond({ clock, path, calm }: { clock: RefObject<BloomClock>; path: StemPath; calm: boolean }) {
  const pads = useRef<Group>(null)
  const stem = useRef<Mesh>(null)
  const { pad, padMat, stemMat, water } = useMemo(
    () => ({
      pad: lilyPad(),
      padMat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: DoubleSide }),
      stemMat: new MeshStandardMaterial({ color: '#5f7f42', roughness: 0.6, clippingPlanes: [new Plane(new Vector3(0, 1, 0), -WATER)] }),
      water: new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } },
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vP; uniform float uTime, uOpen;
          void main(){
            float d = length(vP);
            float wobble = sin(vP.x * 2.3 + uTime * 0.5) * 0.09 + sin(vP.y * 3.1 - uTime * 0.4) * 0.07;
            float rings = pow(0.5 + 0.5 * sin((d + wobble) * 7.5 - uTime * 1.1), 9.0);
            // The flower's reflection, broken up by the ripples.
            float glow = exp(-pow(d + wobble * 1.6, 2.0) * 0.34);
            float shards = pow(0.5 + 0.5 * sin(vP.y * 15.0 + sin(vP.x * 5.0 + uTime * 0.7) * 1.6), 3.0);
            float fade = 1.0 - smoothstep(2.5, 7.5, d);
            vec3 c = vec3(1.0, 0.24, 0.45) * glow * (0.10 + shards * 0.22) * (0.45 + uOpen);
            c += vec3(1.0, 0.62, 0.74) * rings * 0.065 * fade;
            c += vec3(0.10, 0.09, 0.30) * fade * 0.2;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    }),
    [],
  )
  useFrame(({ clock: { elapsedTime } }) => {
    const now = calm ? 0 : elapsedTime
    const open = flowerOpen(clock.current.time)
    water.uniforms.uTime.value = now
    water.uniforms.uOpen.value = open
    const [from, to] = SPECIES.lotus.lift
    stem.current!.position.y = from + (to - from) * open
    pads.current!.children.forEach((child, i) => {
      child.position.y = WATER + 0.01 + Math.sin(now * 0.6 + i * 1.7) * 0.018
      child.rotation.y = PADS[i][3] + Math.sin(now * 0.13 + i) * 0.08
    })
  })
  return (
    <>
      <mesh material={water} rotation-x={-Math.PI / 2} position-y={WATER} renderOrder={-5}>
        <planeGeometry args={[18, 18]} />
      </mesh>
      <mesh ref={stem} geometry={path.geometry} material={stemMat} frustumCulled={false} />
      <group ref={pads}>
        {PADS.map(([x, z, r], i) => (
          <mesh key={i} geometry={pad} material={padMat} position={[x, WATER, z]} scale={[r, r * (0.9 + hash(i) * 0.2), r]} receiveShadow />
        ))}
      </group>
    </>
  )
}
