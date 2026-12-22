import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry,
  Fog, Group, InstancedMesh, LineBasicMaterial, LineSegments, Material, MathUtils, Matrix4,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, Scene, ShadowMaterial, Vector3,
} from 'three'
import { CYCLE, FACTORY, PALETTE } from '../config'
import { createVehicles } from './vehicles'

const { floor, line, oven, light } = FACTORY
export const lanes = Array.from({ length: line.count }, (_, i) =>
  (i - (line.count - 1) / 2) * line.pitch)

function ground(group: Group, workshop: Group) {
  const plane = new PlaneGeometry(floor.width, floor.depth).rotateX(-Math.PI / 2)
  const base = new Mesh(plane, new MeshBasicMaterial({ color: floor.color, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))
  const points: Vector3[] = []
  const w = floor.width / 2, d = floor.depth / 2
  for (let x = -w; x <= w; x += floor.grid) points.push(new Vector3(x, 0, -d), new Vector3(x, 0, d))
  for (let z = -d; z <= d; z += floor.grid) points.push(new Vector3(-w, 0, z), new Vector3(w, 0, z))
  const grid = new LineSegments(new BufferGeometry().setFromPoints(points),
    new LineBasicMaterial({ color: 'rgb(20,40,70)', transparent: true, opacity: floor.opacity,
      depthWrite: false, fog: false }))
  const shadow = new Mesh(plane, new ShadowMaterial({ opacity: light.opacity, depthWrite: false, fog: false }))
  shadow.receiveShadow = true

  const radius = floor.texture / 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = floor.texture
  const ctx = canvas.getContext('2d')!
  const fade = ctx.createRadialGradient(radius, radius, radius * floor.fadeStart, radius, radius, radius)
  fade.addColorStop(0, PALETTE.surface + '00')
  fade.addColorStop(1, PALETTE.surface)
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, floor.texture, floor.texture)
  const edge = new Mesh(plane, new MeshBasicMaterial({ map: new CanvasTexture(canvas),
    color: PALETTE.page, transparent: true, depthWrite: false, fog: false }))
  edge.renderOrder = 1
  group.add(base, grid, edge)
  workshop.add(shadow)
  return grid.material
}

function conveyors(group: Group) {
  const count = Math.round(line.length / line.rollerStep)
  const beds = new InstancedMesh(new BoxGeometry(line.width, line.height, line.length),
    new MeshLambertMaterial({ color: line.color }), lanes.length)
  const steel = new MeshLambertMaterial({ color: oven.frame })
  const rollers = new InstancedMesh(new CylinderGeometry(line.rollerRadius, line.rollerRadius,
    line.width, line.rollerSegments).rotateZ(Math.PI / 2), steel, count * lanes.length)
  const matrix = new Matrix4()
  lanes.forEach((x, lane) => {
    beds.setMatrixAt(lane, matrix.makeTranslation(x, line.height / 2, 0))
    for (let i = 0; i < count; i++) {
      const z = (i + 0.5) * line.rollerStep - line.length / 2
      rollers.setMatrixAt(lane * count + i, matrix.makeTranslation(x, line.height + line.axle, z))
    }
  })
  group.add(beds, rollers)
  const rails = new InstancedMesh(new BoxGeometry(line.rail, line.rail, line.length), steel, lanes.length * 2)
  lanes.forEach((x, lane) => {
    for (const side of [-1, 1]) {
      rails.setMatrixAt(lane * 2 + (side > 0 ? 1 : 0), matrix.makeTranslation(
        x + side * (line.width - line.rail) / 2, line.height + line.axle, 0))
    }
  })
  group.add(rails)
}

export type ChamberControls = {
  setDoor: (line: number, open: number) => void
  setLamp: (line: number, color: Color) => void
}

export function chambers(group: Group): ChamberControls {
  const { width, length, height, gap, trim, shell, frame, opening, lamp } = oven
  const side = (width - line.width) / 2
  const lintel = height - opening
  const parts: { matrix: Matrix4, color: Color }[] = []
  const windows = new InstancedMesh(new BoxGeometry(trim, oven.windowHeight, length / oven.panelCount - gap),
    new MeshBasicMaterial({ color: PALETTE.accent2, transparent: true, opacity: oven.glazing, depthWrite: false }),
    lanes.length * oven.centers.length * oven.panelCount)
  windows.renderOrder = 1
  let pane = 0
  const lamps = new InstancedMesh(new BoxGeometry(trim, lamp, lamp), new MeshBasicMaterial(),
    lanes.length * oven.centers.length * 2)
  const matrix = new Matrix4()
  let index = 0
  for (const x of lanes) {
    for (const z of oven.centers) {
      function box(w: number, h: number, d: number, dx: number, y: number, dz: number, color: string) {
        parts.push({ matrix: new Matrix4().makeScale(w, h, d).setPosition(x + dx, y, z + dz),
          color: new Color(color) })
      }
      box(width, lintel, length, 0, opening + lintel / 2, 0, shell)
      for (const s of [-1, 1]) {
        const wall = s * (width - side) / 2
        const end = s * length / 2
        box(side + gap * 2, oven.plinth, length + gap, wall, oven.plinth / 2, 0, PALETTE.ink2)
        const base = s > 0 ? opening - oven.windowHeight : opening
        box(side, base, length, wall, base / 2, 0, shell)
        box(side + trim, gap, length, wall, gap / 2, 0, frame)
        box(trim, trim, length, s * (width - trim) / 2, height + trim / 2, 0, frame)
        box(width - trim * 2, trim, trim, 0, height + trim / 2, end - s * trim / 2, frame)
        box(line.width, lintel, trim, 0, opening + lintel / 2, end + s * trim / 2, PALETTE.ink2)
        for (const k of [-1, 1]) {
          const door = (line.width - gap) / 2
          box(door, lintel - gap, trim, k * (door + gap) / 2, opening + lintel / 2,
            end + s * (trim + trim / 2), frame)
          box(trim, opening, trim, k * (line.width + trim) / 2, opening / 2,
            end + s * trim / 2, PALETTE.ink2)
        }
        lamps.setMatrixAt(index++, matrix.makeTranslation(x + (width + trim) / 2,
          opening + lintel / 2, z + end - s * lamp))
        const pitch = length / oven.panelCount
        for (let i = 0; i < oven.panelCount; i++) {
          const dz = (i + 0.5) * pitch - length / 2
          if (s > 0) windows.setMatrixAt(pane++, matrix.makeTranslation(
            x + (width + trim) / 2, opening - oven.windowHeight / 2, z + dz))
          box(trim, height, trim, s * (width + trim) / 2, height / 2,
            dz - pitch / 2 + trim / 2, frame)
        }
        for (let i = 0; i < oven.ventCount; i++) {
          box(oven.ventWidth, trim, trim, 0, height + trim / 2,
            s * length / 4 + (i - (oven.ventCount - 1) / 2) * oven.ventStep, frame)
        }
      }
    }
  }
  const walls = new InstancedMesh(new BoxGeometry(),
    new MeshStandardMaterial({ roughness: oven.roughness }), parts.length)
  parts.forEach(({ matrix, color }, i) => {
    walls.setMatrixAt(i, matrix)
    walls.setColorAt(i, color)
  })
  walls.castShadow = walls.receiveShadow = true
  const leaf = line.width / 2
  const bottom = line.height + line.axle + line.rollerRadius
  const doors = new InstancedMesh(new BoxGeometry(leaf - CYCLE.seam, opening - bottom, trim),
    new MeshStandardMaterial({ color: frame, roughness: oven.roughness }), lanes.length * 4)
  const previous = lanes.map(() => -1)
  function setDoor(lane: number, open: number) {
    if (open === previous[lane]) return
    previous[lane] = open
    const slide = MathUtils.smoothstep(open, 0, 1)
    const center = oven.centers[CYCLE.station[lane]]
    let i = lane * 4
    for (const end of [-1, 1]) {
      for (const side of [-1, 1]) {
        doors.setMatrixAt(i++, matrix.makeTranslation(lanes[lane] + side * leaf * (0.5 + slide),
          (opening + bottom) / 2, center + end * (length / 2 + trim)))
      }
    }
    doors.instanceMatrix.needsUpdate = true
  }

  const green = new Color(PALETTE.ok)
  const blue = new Color(PALETTE.accent)
  function setLamp(lane: number, color: Color) {
    const station = lane * oven.centers.length + CYCLE.station[lane]
    lamps.setColorAt(station * 2, color)
    lamps.setColorAt(station * 2 + 1, color)
    lamps.instanceColor!.needsUpdate = true
  }
  for (let i = 0; i < lamps.count; i++) {
    lamps.setColorAt(i, Math.floor(i / 2) === CYCLE.maintenance ? blue : green)
  }
  lanes.forEach((_, lane) => setDoor(lane, 1))
  group.add(walls, windows, lamps, doors)
  return { setDoor, setLamp }
}

// 雾沿输送方向衰减，四条线在相同的纵向位置穿过雾区。
function longitudinalFog(material: Material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', `
      #ifdef USE_FOG
        vFogDepth = abs((transpose(mat3(viewMatrix)) * mvPosition.xyz).z + cameraPosition.z);
      #endif`)
  }
}

export function createFactory(scene: Scene) {
  const group = new Group()
  const workshop = new Group()
  scene.add(group)
  group.add(workshop)
  scene.fog = new Fog(PALETTE.page, CYCLE.fogStart, CYCLE.fogEnd)
  const grid = ground(group, workshop)
  conveyors(workshop)
  const controls = chambers(workshop)
  const update = createVehicles(workshop, lanes, controls)
  const materials = new Set<Material>()
  workshop.traverse(child => {
    if (child instanceof Mesh) materials.add(child.material)
  })
  materials.forEach(longitudinalFog)
  return (seconds: number, alarm: boolean, still: boolean) => {
    grid.opacity = floor.opacity * (alarm ? floor.closeGrid : 1)
    return update(seconds, alarm, still)
  }
}
