import { Color, DirectionalLight, HemisphereLight, MathUtils, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { CCTV, CYCLE, FACTORY, PALETTE, VIEW } from '../config'
import { PAGES, type SceneKey } from '../director'
import { updateDevice } from '../pages/p2-monitor'
import { lanes, type createFactory } from './factory'

const { framing, light, oven } = FACTORY

function illuminate(scene: Scene, camera: PerspectiveCamera) {
  const sun = new DirectionalLight(PALETTE.surface, light.sun)
  sun.position.set(...light.position)
  sun.castShadow = true
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  sun.shadow.mapSize.setScalar(light.shadowSize)
  const r = light.extent
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: r * 3 })
  sun.shadow.normalBias = light.bias
  const fill = new DirectionalLight(PALETTE.surface, light.fill)
  fill.position.setScalar(0)
  camera.add(fill)
  scene.add(sun, camera, new HemisphereLight(PALETTE.surface, PALETTE.surface, light.sky))
}

// 将旧视口中的八个点击区映射到烘房包围盒。缩放时整个 SVG 跟随相机。
function alignTargets(camera: PerspectiveCamera, overlay: SVGSVGElement) {
  const [width, height] = framing.design
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const point = new Vector3()
  const style = overlay.style
  overlay.querySelectorAll<SVGPolygonElement>('polygon').forEach((polygon, i) => {
    const x = lanes[Math.floor(i / oven.centers.length)]
    const z = oven.centers[i % oven.centers.length]
    const bounds = polygon.getBBox()
    let left: number = width, right = 0, top: number = height, bottom = 0
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        for (const y of [0, oven.height]) {
          point.set(x + side * oven.width / 2, y, z + end * oven.length / 2).project(camera)
          const u = (1 + point.x) * width / 2, v = (1 - point.y) * height / 2
          left = Math.min(left, u)
          right = Math.max(right, u)
          top = Math.min(top, v)
          bottom = Math.max(bottom, v)
        }
      }
    }
    const sx = (right - left) / bounds.width, sy = (bottom - top) / bounds.height
    style.setProperty(`--target-${i}`,
      `matrix(${sx},0,0,${sy},${left - sx * bounds.x},${top - sy * bounds.y})`)
    style.setProperty(`--marker-${i}`,
      `translate(${(left + right) / 2}px,${(top + bottom) / 2}px) scale(${framing.tagScale})`)
  })
}

// 监控只复用主画布的一小块缓冲区，每帧最多取一路，随后绘制完整主视图。
function monitorFeeds(renderer: WebGLRenderer, scene: Scene, start: () => void) {
  const views = lanes.map((x, lane) => {
    const z = oven.centers[CYCLE.station[lane]]
    const side = Math.sign(z)
    const camera = new PerspectiveCamera(CCTV.fov, CCTV.size[0] / CCTV.size[1])
    const [dx, dy, dz] = CCTV.offset
    const [tx, ty, tz] = CCTV.lookAt
    camera.position.set(x + dx, dy, z + side * dz)
    camera.lookAt(x + tx, ty, z + side * tz)
    return camera
  })
  const canvas = renderer.domElement
  let screens: HTMLCanvasElement[] = []
  let next = 0, pending = 0, due = 0
  canvas.addEventListener(CCTV.event, event => {
    screens = (event as CustomEvent<HTMLCanvasElement[]>).detail
    next = due = 0
    pending = screens.length
    start()
  })

  return (now: number, width: number, height: number, still: boolean, refresh: boolean) => {
    if (refresh) pending = screens.length
    if (!screens.length || (!pending && (still || now < due))) return false
    const screen = screens[next]
    const camera = views[Number(screen.dataset.lane)]
    next = (next + 1) % screens.length
    const fps = screens.length === 1 ? CCTV.focusFps : CCTV.listFps * screens.length
    due = now + VIEW.milliseconds / fps
    const dpr = renderer.getPixelRatio()
    const w = screen.width / dpr, h = screen.height / dpr
    renderer.setScissorTest(true)
    renderer.setScissor(0, 0, w, h)
    renderer.setViewport(0, 0, w, h)
    renderer.render(scene, camera)
    screen.getContext('2d')?.drawImage(canvas, 0, canvas.height - screen.height,
      screen.width, screen.height, 0, 0, screen.width, screen.height)
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, width, height)
    if (pending) pending--
    return pending > 0
  }
}

export function createStage(canvas: HTMLCanvasElement) {
  let renderer: WebGLRenderer
  try {
    const context = canvas.getContext('webgl2', { antialias: true })
    if (!context) return null
    renderer = new WebGLRenderer({ canvas, context, antialias: true })
  } catch {
    return null
  }
  const scene = new Scene()
  scene.background = new Color(PALETTE.page)
  const camera = new PerspectiveCamera(VIEW.fov)
  camera.position.set(...framing.camera)
  camera.lookAt(0, 0, 0)
  illuminate(scene, camera)
  const reduced = matchMedia(VIEW.reducedMedia)
  const mobile = matchMedia(VIEW.mobileMedia)
  let shadows = true, dprLimit: number = VIEW.maxDpr
  let elapsed = 0, samples = 0, slow = 0
  let overlay: SVGSVGElement | null = null
  let projected = false
  let animate: ReturnType<typeof createFactory>
  let key: SceneKey = 'overview'
  let width = 0, height = 0, magnification: number = framing.closeup
  let frame = 0, seconds = 0, last = 0
  const status: boolean[] = []
  const capture = monitorFeeds(renderer, scene, start)

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    renderer.shadowMap.enabled = !mobile.matches && shadows
    const cap = mobile.matches ? Math.min(dprLimit, VIEW.mobileDpr) : dprLimit
    const dpr = Math.min(devicePixelRatio, cap)
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr)
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      renderer.setSize(width, height, false)
    }
    projected = false
    start()
  }

  function project() {
    const target = key === 'hero' ? framing.overview : framing.closeup
    if (projected && magnification === target) return
    projected = true
    magnification = reduced.matches || Math.abs(target - magnification) < VIEW.epsilon
      ? target : MathUtils.lerp(magnification, target, VIEW.damp)
    if (!overlay) {
      overlay = canvas.parentElement!.querySelector<SVGSVGElement>('.targets')!
      alignTargets(camera, overlay)
    }
    camera.zoom = magnification
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    overlay.style.setProperty('--projection', String(magnification))
  }

  function adapt(delta: number) {
    elapsed += delta
    samples++
    if (elapsed < VIEW.sampleSeconds) return
    slow = samples / elapsed < VIEW.fpsFloor ? slow + elapsed : 0
    elapsed = samples = 0
    if (slow < VIEW.slowSeconds) return
    slow = 0
    // 本场景没有后处理和粒子，跳过未启用的两级。
    if (renderer.shadowMap.enabled) shadows = false
    else if (renderer.getPixelRatio() > VIEW.lowDpr) dprLimit = VIEW.lowDpr
    else return
    resize()
  }

  function render(now: number) {
    frame = 0
    if (PAGES[key] !== 'monitor' || !width || !height) return
    if (last && !reduced.matches) {
      const delta = (now - last) / VIEW.milliseconds
      seconds += delta
      adapt(delta)
    }
    const refresh = !last
    last = now
    project()
    const alarm = key === 'problem'
    const busy = animate(seconds, alarm, reduced.matches)
    busy.forEach((working, i) => {
      if (status[i] !== working) {
        status[i] = working
        updateDevice(i, working, alarm)
      }
    })
    const pending = capture(now, width, height, reduced.matches, refresh)
    renderer.render(scene, camera)
    if (pending || !reduced.matches) start()
  }

  function start() {
    if (!frame && !document.hidden && PAGES[key] === 'monitor') frame = requestAnimationFrame(render)
  }
  new ResizeObserver(resize).observe(canvas)
  window.addEventListener('resize', resize)
  function restart() {
    last = elapsed = samples = slow = 0
    start()
  }
  document.addEventListener('visibilitychange', restart)
  mobile.addEventListener('change', resize)
  reduced.addEventListener('change', restart)
  resize()

  return {
    scene,
    onFrame(update: ReturnType<typeof createFactory>) {
      animate = update
      // 初次进入监测页前预编译材质，非监测页不运行渲染循环。
      window.requestIdleCallback?.(() => {
        if (!overlay && !document.hidden && PAGES[key] !== 'monitor') {
          void renderer.compileAsync(scene, camera)
        }
      })
    },
    setCamera(next: SceneKey) {
      if (PAGES[key] !== 'monitor') {
        magnification = next === 'hero' ? framing.overview : framing.closeup
      }
      key = next
      projected = false
      status.length = 0
      restart()
    },
  }
}
