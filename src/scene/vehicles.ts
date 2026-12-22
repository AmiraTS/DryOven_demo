import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  Group, Mesh, MeshStandardMaterial, PointLight,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CYCLE, FACTORY, PALETTE } from '../config'
import type { ChamberControls } from './factory'

const { car, agv, line, oven } = FACTORY
const half = (car.width - car.pillar) / 2
const beltTop = line.height + line.axle + line.rollerRadius

// 每个截面从左下角开始，沿车头方向依次封闭四个侧面。
function shell(rows: number[][]) {
  const indices = [0, 3, 2, 0, 2, 1]
  const end = (rows.length - 1) * 4
  for (let i = 0; i < end; i++) {
    const j = i % 4 === 3 ? i - 3 : i + 1
    indices.push(i, j, j + 4, i, j + 4, i + 4)
  }
  indices.push(end, end + 1, end + 2, end, end + 2, end + 3)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(rows.flat(), 3))
  geometry.setIndex(indices)
  const flat = geometry.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

export function buildProceduralCar() {
  const group = new Group()
  const paint = new MeshStandardMaterial({
    color: car.paint, roughness: car.roughness, metalness: car.metalness,
  })
  const glass = new MeshStandardMaterial({ color: car.glass, roughness: car.glassRoughness })
  const lower = shell(car.sections.map(([z, h, w]) => {
    const x = half * w, y = car.height * h, p = z * (car.length - car.pillar)
    const base = car.wheel / 2
    return [-x, base, p, x, base, p, x, y, p, -x, y, p]
  }))
  const roof = half * car.roofWidth
  const sill = car.height * car.sill
  const top = car.height * car.roofHeight
  const cabin = shell([[car.rear, car.roofRear], [car.front, car.roofFront]].map(([a, b]) => {
    const z = a * car.length, r = b * car.length
    return [-half, sill, z, half, sill, z, roof, top, r, -roof, top, r]
  }))
  const lid = new BoxGeometry(roof * 2, car.height - top, (car.roofFront - car.roofRear) * car.length)
    .translate(0, (car.height + top) / 2, (car.roofFront + car.roofRear) * car.length / 2)
  const pillars: BufferGeometry[] = []
  for (const [a, b] of [[car.rear, car.roofRear], [0, 0], [car.front, car.roofFront]]) {
    for (const sign of [-1, 1]) {
      const post = new BoxGeometry(car.pillar, top - sill, car.pillar)
      const p = post.attributes.position
      for (let i = 0; i < p.count; i++) {
        const upper = p.getY(i) > 0
        p.setXYZ(i, p.getX(i) + sign * (upper ? roof : half),
          upper ? top : sill, p.getZ(i) + (upper ? b : a) * car.length)
      }
      post.computeVertexNormals()
      pillars.push(post.deleteAttribute('uv').toNonIndexed())
    }
  }
  lid.deleteAttribute('uv')
  group.add(new Mesh(mergeGeometries([lower, lid.toNonIndexed(), ...pillars]), paint))
  group.add(new Mesh(cabin, glass))

  const dark: BufferGeometry[] = []
  const metal: BufferGeometry[] = []
  const axle = (r: number, width: number) =>
    new CylinderGeometry(r, r, width, line.segments).rotateZ(Math.PI / 2)
  for (const s of [-1, 1]) {
    const z = s * car.wheelBase / 2
    metal.push(axle(car.hub, car.width).translate(0, car.wheel, z))
    for (const side of [-1, 1]) {
      dark.push(axle(car.wheel, car.tire).translate(side * (half - car.tire / 2 + car.pillar / 4), car.wheel, z))
    }
    dark.push(new BoxGeometry(half, car.bumper, car.pillar)
      .translate(0, car.wheel, s * (car.length - car.pillar) / 2))
    metal.push(new BoxGeometry(car.headlight, car.bumper / 2, car.pillar)
      .translate(s * (half - car.headlight), car.wheel + car.bumper, (car.length - car.pillar) / 2))
  }
  group.add(new Mesh(mergeGeometries(dark), new MeshStandardMaterial({ color: PALETTE.ink2 })))
  group.add(new Mesh(mergeGeometries(metal), new MeshStandardMaterial({ color: PALETTE.accent2 })))
  return group
}

const { states, start, end, door, dry, lamp, fade, pause } = CYCLE
const passing = (oven.length + car.length) / (2 * car.speed)
const transit = passing + door
export const period = (start - end) / car.speed + 2 * door + dry + pause
const green = new Color(PALETTE.ok)
const amber = new Color(PALETTE.warn)
const red = new Color(PALETTE.bad)

// 用各线的行进方向换算里程。只有关门、烘干和开门期间车身静止。
export function sampleCycle(seconds: number, lane: number, fault = false, still = false) {
  const direction = CYCLE.direction[lane]
  const center = oven.centers[CYCLE.station[lane]]
  const time = (seconds + lane * period * CYCLE.phase) % period
  const arrival = (start + center * direction) / car.speed
  const enter = arrival - passing
  const closed = arrival + door
  const exit = closed + dry
  const leave = exit + transit
  const stop = period - pause

  if (fault || still || (time >= closed && time < exit)) {
    const elapsed = fault || still ? lamp : time - closed
    return { state: states.DRY, z: center, opacity: 1, open: 0,
      heat: Math.min(1, elapsed / lamp), elapsed }
  }
  if (time < enter) {
    return { state: states.SPAWN, z: direction * (car.speed * time - start),
      opacity: Math.min(1, time / fade), open: 1, heat: 0, elapsed: time }
  }
  if (time < closed) {
    const z = center - direction * car.speed * Math.max(0, arrival - time)
    return { state: states.ENTER, z, opacity: 1, open: Math.min(1, (closed - time) / door),
      heat: 0, elapsed: time - enter }
  }
  if (time < leave) {
    const elapsed = time - exit
    const z = center + direction * car.speed * Math.max(0, elapsed - door)
    return { state: states.EXIT, z, opacity: 1, open: Math.min(1, elapsed / door),
      heat: Math.max(0, 1 - elapsed / lamp), elapsed }
  }
  const remaining = Math.max(0, stop - time)
  return { state: states.DESPAWN, z: -direction * (end + car.speed * remaining),
    opacity: Math.min(1, remaining / fade), open: 1, heat: 0, elapsed: time - leave }
}

export function createVehicles(parent: Group, lines: number[], controls: ChamberControls) {
  const model = buildProceduralCar()
  const vehicles = lines.map((x, lane) => {
    const body = model.clone()
    const materials = body.children.map(child => {
      const part = child as Mesh<BufferGeometry, MeshStandardMaterial>
      part.material = part.material.clone()
      part.material.transparent = true
      return part.material
    })
    materials[0].emissive.set(PALETTE.surface)
    body.rotation.y = CYCLE.direction[lane] < 0 ? Math.PI : 0
    body.position.set(x, beltTop, -CYCLE.direction[lane] * start)
    const source = new PointLight(PALETTE.surface, 0, oven.length / 2)
    source.position.set(x, oven.opening - oven.gap, oven.centers[CYCLE.station[lane]])
    parent.add(body, source)
    return { body, materials, source, color: new Color() }
  })

  const carts = lines.slice(1).map(x => {
    const cart = new Group()
    const base = new Mesh(new BoxGeometry(agv.width, agv.height, agv.length),
      new MeshStandardMaterial({ color: oven.frame }))
    const tray = new Mesh(new BoxGeometry(agv.width, agv.tray, agv.length),
      new MeshStandardMaterial({ color: PALETTE.accent2 }))
    base.position.y = agv.height / 2
    tray.position.y = agv.height + agv.tray / 2
    cart.add(base, tray)
    cart.position.x = x - line.pitch / 2
    parent.add(cart)
    return cart
  })

  const busy = Array<boolean>(lines.length * oven.centers.length).fill(false)
  return (seconds: number, alarm: boolean, still: boolean) => {
    vehicles.forEach(({ body, materials, source, color }, lane) => {
      const fault = alarm && lane === CYCLE.faultLine
      const pose = sampleCycle(seconds, lane, fault, still)
      const drying = pose.state === states.DRY
      busy[lane * oven.centers.length + CYCLE.station[lane]] = drying
      body.position.z = pose.z
      for (const material of materials) {
        material.opacity = pose.opacity
        material.depthWrite = pose.opacity >= CYCLE.opaque
      }
      materials[0].emissiveIntensity = drying ? car.glow : 0
      const wave = still || fault ? 0 : CYCLE.pulse * Math.sin(pose.elapsed * CYCLE.frequency)
      source.intensity = drying ? CYCLE.intensity * (1 + wave) : 0
      controls.setDoor(lane, pose.open)
      controls.setLamp(lane, fault ? red : color.copy(green).lerp(amber, pose.heat))
    })
    carts.forEach((cart, i) => {
      const cycle = 2 * agv.travel
      const distance = ((still ? 0 : seconds) * agv.speed + cycle * i / carts.length) % cycle
      cart.position.z = agv.travel / 2 - Math.abs(distance - agv.travel)
    })
    return busy
  }
}
