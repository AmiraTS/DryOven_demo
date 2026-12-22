export const PALETTE = {
  page: '#e6edf4',
  surface: '#ffffff',
  soft: '#f2f6fa',
  strong: '#e5ecf3',
  ink: '#17222e',
  ink2: '#4e5b68',
  ink3: '#727e8a',
  accent: '#3a6e9c',
  accent2: '#7fa6c8',
  accentSoft: '#e3eef8',
  ok: '#3c7f5b',
  warn: '#b37a1e',
  bad: '#c2452f',
  line: 'rgba(20,40,70,.07)',
  line2: 'rgba(20,40,70,.13)',
} as const

export const SCENES = [
  { key: 'hero', label: '全景' },
  { key: 'problem', label: '现状' },
  { key: 'arch', label: '产品结构' },
  { key: 'twin', label: '数字孪生' },
  { key: 'dispatch', label: '智能调配' },
  { key: 'predict', label: '开机预测' },
  { key: 'calendar', label: '日历与工单' },
  { key: 'model', label: 'AI 辅助建模' },
  { key: 'close', label: '结果' },
] as const

export type Vec3 = readonly [number, number, number]
export type CameraPose = { pos: Vec3, target: Vec3 }
export type FogRange = { near: number, far: number }
export type CameraState = CameraPose & { fog: FogRange }

export const CAM_KEYS = [
  { pos: [30, 26, 34], target: [0, 2, 0] },
  { pos: [16, 10, 22], target: [2, 2, -2] },
  { pos: [8, 34, 26], target: [0, 6, 0] },
  { pos: [12, 9, 14], target: [4, 2, 0] },
  { pos: [-6, 11, 18], target: [-4, 2, 0] },
  { pos: [0, 18, 16], target: [0, 3, -2] },
  { pos: [0, 6, 26], target: [0, 3, 0] },
  { pos: [6, 5, 9], target: [0, 1.5, 0] },
  { pos: [34, 30, 38], target: [0, 2, 0] },
] as const satisfies readonly CameraPose[] & { length: typeof SCENES.length }

export const FOG = {
  normal: { near: 80, far: 120 },
  problem: { near: 20, far: 60 },
} as const satisfies Record<string, FogRange>

export const FACTORY = {
  floor: { width: 80, depth: 84, grid: 2, color: '#eef3f8', opacity: 0.07,
    texture: 256, fadeStart: 0.68, closeGrid: 0.5 },
  line: { count: 4, pitch: 10, length: 72, width: 2.4, height: 0.18,
    color: '#dfe7ee', rollerStep: 1.2, rollerRadius: 0.12, axle: 0.15,
    rail: 0.1, segments: 12, rollerSegments: 8 },
  oven: { width: 3.2, height: 3, length: 8, centers: [-6, 6], gap: 0.1,
    trim: 0.05, shell: '#ffffff', frame: '#c8d6e2', roughness: 0.85,
    lamp: 0.42, opening: 2.12, panelCount: 4, ventCount: 9,
    plinth: 0.02, windowHeight: 1.25, glazing: 0.36, ventStep: 0.12, ventWidth: 1.5 },
  car: { speed: 1.6, length: 4.4, width: 1.9, height: 1.4,
    paint: '#f7fafc', glass: '#8aa6bd', roughness: 0.6, metalness: 0.05,
    glassRoughness: 0.3, glow: 0.15,
    // 车身截面以全长、全高和半宽为单位。
    sections: [[-0.5, 0.44, 0.90], [-0.46, 0.52, 1], [-0.33, 0.54, 1],
      [0.24, 0.54, 1], [0.46, 0.46, 0.98], [0.5, 0.36, 0.88]],
    sill: 0.54, rear: -0.33, front: 0.24, roofRear: -0.20, roofFront: 0.08,
    tire: 0.21, hub: 0.18, bumper: 0.16, headlight: 0.38,
    roofWidth: 0.75, roofHeight: 0.94, pillar: 0.065, wheel: 0.31, wheelBase: 2.8 },
  agv: { width: 0.9, height: 0.5, length: 1.4, tray: 0.2, speed: 0.8, travel: 30 },
  light: { sky: 1.58, sun: 1.1, fill: 0.25, shadowSize: 1024, extent: 32,
    bias: 0.025, opacity: 0.19, position: [12, 32, 18] },
  framing: { camera: [72, 56, 0], design: [860, 520],
    overview: 0.84, closeup: 1.32, tagScale: 0.68 },
} as const

export const VIEW = {
  fov: 26,
  maxDpr: 2,
  mobileDpr: 1.5,
  lowDpr: 1.25,
  mobileMedia: '(pointer: coarse), (max-width: 768px)',
  reducedMedia: '(prefers-reduced-motion: reduce)',
  fpsFloor: 28, slowSeconds: 2, sampleSeconds: 0.5, milliseconds: 1000, epsilon: 0.0001,
  damp: 0.10,
} as const

export const CYCLE = {
  states: { SPAWN: 'SPAWN', ENTER: 'ENTER', DRY: 'DRY', EXIT: 'EXIT', DESPAWN: 'DESPAWN' },
  start: 34, end: -34, direction: [-1, 1, -1, 1], fade: 2, pause: 3,
  door: 0.6, lamp: 1, dry: 6, opaque: 0.98, phase: 1 / FACTORY.line.count,
  // 每线一台主烘房，另一台直通。避开 06 号维修工位。
  station: [1, 0, 0, 1], faultLine: 0, maintenance: 5,
  intensity: 0.3, pulse: 0.06, frequency: 3, seam: 0.025,
  fogStart: 19, fogEnd: 36,
} as const

export const CCTV = {
  event: 'monitor-feeds', size: [384, 216], fov: 42, listFps: 5, focusFps: 12,
  offset: [4.6, 4.3, 12], lookAt: [0, 1.2, 4],
} as const
