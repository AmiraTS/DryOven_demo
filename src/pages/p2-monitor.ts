import { CCTV, CYCLE, FACTORY, PALETTE } from '../config'
import { machines, machineName, openOrder, orders } from './p4-orders'

const metrics = [['温度', '178', '℃'], ['湿度', '46', '%RH'], ['焓值', '62', 'kJ·kg⁻¹'], ['节拍', '96', 's']]
const states = {
  idle: ['空闲', 'ok', PALETTE.ok],
  working: ['工作', 'warn', PALETTE.warn],
  fault: ['故障', 'bad', PALETTE.bad],
  repair: ['维修', 'repair', PALETTE.accent],
} as const
const faultIndex = 1
const repairIndex = 5
const labels = ['车身线框', '白模', '装配']
const zoomLevels = ['small', 'fit', 'large', 'near']
// 固定镜头下各烘房在 860 × 520 视口中的屋顶中心与外轮廓。
const outlines = [
  [359, 73, '376,55 398,64 399,89 343,118 322,108 319,82'],
  [264, 118, '287,96 308,108 312,134 244,170 223,157 217,129'],
  [431, 106, '446,85 471,96 470,122 415,156 390,143 389,116'],
  [336, 159, '357,134 382,147 384,175 316,216 291,200 287,172'],
  [514, 145, '527,121 556,133 553,160 499,200 470,185 471,157'],
  [421, 207, '440,177 469,192 468,221 401,270 372,252 370,222'],
  [612, 190, '621,162 655,176 649,205 597,251 564,234 567,204'],
  [522, 264, '537,228 572,247 568,277 503,336 468,313 469,283'],
] as const
let fields: HTMLElement[] = []
let selected = faultIndex
let tag: SVGTextElement | null = null

export function updateDevice(index: number, working: boolean, alarm: boolean) {
  const key = alarm && index === faultIndex ? 'fault' : index === repairIndex ? 'repair'
    : working ? 'working' : 'idle'
  const [label, tone, color] = states[key]
  const field = fields[index]
  if (field && field.textContent !== label) {
    field.className = `state ${tone}`
    field.textContent = label
    if (selected === index && tag) tag.textContent = `${machines[index]} · ${label}`
  }
  return color
}

function mountCameras(viewport: HTMLElement, stage: HTMLCanvasElement) {
  if (document.body.classList.contains('no-webgl')) return
  const panel = document.createElement('section')
  panel.className = 'cctv'
  panel.innerHTML = `<div class="feeds" id="camera-feeds" hidden></div>
    <button class="camera-toggle" aria-expanded="false" aria-controls="camera-feeds">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <rect x="1" y="5" width="12" height="10" rx="2"/><path d="M13 9l6-4v10l-6-4z"/>
      </svg>模拟监控 <span>${FACTORY.line.count} 路</span></button>`
  viewport.append(panel)
  const toggle = panel.querySelector('button')!
  const list = panel.querySelector<HTMLElement>('.feeds')!
  const feeds = CYCLE.station.map((station, lane) => {
    const id = machines[lane * FACTORY.oven.centers.length + station]
    const gate = FACTORY.oven.centers[station] * CYCLE.direction[lane] < 0 ? '入口' : '出口'
    const tile = document.createElement('button')
    tile.innerHTML = `<canvas aria-hidden="true"></canvas><span>${id.slice(-2)} 线 · ${gate}</span>
      <code>${id}</code>`
    const screen = tile.querySelector('canvas')!
    screen.dataset.lane = String(lane)
    tile.onclick = () => show(true, tile.getAttribute('aria-pressed') === 'true' ? -1 : lane)
    list.append(tile)
    return { tile, screen }
  })

  function show(open: boolean, selected = -1) {
    list.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
    list.classList.toggle('focused', selected >= 0)
    const active: HTMLCanvasElement[] = []
    feeds.forEach(({ tile, screen }, i) => {
      const focused = selected === i
      tile.hidden = selected >= 0 && !focused
      tile.setAttribute('aria-pressed', String(focused))
      tile.title = focused ? '返回四路监控' : '放大监控画面'
      if (open && !tile.hidden) {
        const scale = focused ? 1 : 2
        screen.width = CCTV.size[0] / scale
        screen.height = CCTV.size[1] / scale
        active.push(screen)
      }
    })
    stage.dispatchEvent(new CustomEvent(CCTV.event, { detail: active }))
  }
  toggle.onclick = () => show(list.hidden)
  panel.onkeydown = event => {
    if (event.key === 'Escape') {
      show(false)
      toggle.focus()
    }
  }
}

export function mountMonitor(root: HTMLElement) {
  const viewport = root.querySelector<HTMLElement>('.viewport')!
  const canvas = viewport.querySelector('canvas')!
  const lines = [...new Set(machines.map(id => id.slice(-2)))]
  const values = metrics.map(([label, value, unit]) =>
    `<div>${label}<b>${value}</b><small>${unit}</small></div>`).join('')
  root.insertAdjacentHTML('afterbegin', `<header class="page-head">
      <h3>设备状态监测</h3><select aria-label="监测产线"><option value="">全部产线</option>
      ${lines.map(line => `<option value="${line}">${line}线</option>`).join('')}</select>
      <span class="btn state ok">实时</span></header>
    <div class="alarm panel"><strong class="state bad">02号烘房故障　·　温度异常</strong><button>查看工单</button></div>
    <section class="equipment panel"><table class="data-table">
      <thead><tr><th>设备号</th><th>产线</th><th>状态</th></tr></thead>
      <tbody>${machines.map((id, i) =>
        `<tr><td colspan="3"><button class="device" data-device="${i}" aria-expanded="false">
          <code>${id}</code><span>${id.slice(-2)}</span><span class="state"></span></button>
          <div class="readings" hidden>${values}<button>设备详情 ›</button>
            <p hidden>${machineName(i)} · ${id.slice(-2)}线</p></div></td></tr>`).join('')}</tbody>
    </table></section>
    <div class="metrics panel">${values}</div>
    <header class="comparison"><h3>车身建模</h3><span>面数 8.2k</span><span>体积 380KB</span><span>帧率 60</span></header>
    <div class="model-labels">${labels.map(label => `<b>${label}</b>`).join('')}</div>`)
  viewport.insertAdjacentHTML('beforeend', `<div class="plant">
      <svg class="targets" viewBox="0 0 860 520" aria-hidden="true">
        ${outlines.map(([, , points], i) => `<polygon data-device="${i}" points="${points}"/>`).join('')}
        <g class="callout"><path d="M0 0l58 -74h76"/><circle r="4"/>
          <rect x="50" y="-104" width="166" height="32" rx="4"/><text x="133" y="-82"></text></g>
      </svg></div>
    <div class="view-tools"><button class="btn" aria-label="还原视图">⛶</button>
      <button class="btn" aria-label="放大">＋</button><button class="btn" aria-label="缩小">−</button></div>
    <div class="legend">${Object.values(states).map(([label, tone]) =>
      `<span class="state ${tone}">${label}</span>`).join('')}</div>
    <p class="fallback">当前浏览器不支持 WebGL</p>`)
  const plant = viewport.querySelector<HTMLElement>('.plant')!
  plant.prepend(canvas)
  mountCameras(viewport, canvas)
  const callout = plant.querySelector('g')!
  tag = callout.querySelector('text')
  fields = Array.from(root.querySelectorAll<HTMLElement>('.device .state'))
  const rows = Array.from(root.querySelectorAll<HTMLTableRowElement>('tbody tr'))
  const polygons = plant.querySelectorAll('polygon')
  const filter = root.querySelector('select')!
  function expand(index: number) {
    selected = index
    rows.forEach((row, i) => {
      row.querySelector('.device')!.setAttribute('aria-expanded', String(i === index))
      row.querySelector<HTMLElement>('.readings')!.hidden = i !== index
      polygons[i].classList.toggle('chosen', i === index)
    })
    callout.setAttribute('visibility', index < 0 ? 'hidden' : 'visible')
    if (index < 0) return
    const [x, y] = outlines[index]
    callout.setAttribute('transform', `translate(${x} ${y})`)
    tag!.textContent = `${machines[index]} · ${fields[index].textContent}`
  }
  function filterRows() {
    rows.forEach((row, i) => { row.hidden = !machines[i].endsWith(filter.value) })
  }
  filter.onchange = () => {
    filterRows()
    expand(rows.findIndex(row => !row.hidden))
  }
  root.addEventListener('click', event => {
    const target = event.target as Element
    const device = target.closest<HTMLElement>('[data-device]')
    if (device) {
      const i = Number(device.dataset.device)
      if (rows[i].hidden) { filter.value = ''; filterRows() }
      expand(i === selected ? -1 : i)
    }
    if (target.matches('.readings button')) {
      const info = target.nextElementSibling as HTMLElement
      info.hidden = !info.hidden
    }
  })
  root.querySelector<HTMLButtonElement>('.alarm button')!.onclick = () =>
    openOrder(orders.find(item => item.device === faultIndex && item.tab === '故障工单')?.id)
  let zoom = 1
  viewport.querySelectorAll<HTMLButtonElement>('.view-tools button').forEach((button, i) => {
    button.onclick = () => {
      zoom = i === 0 ? 1 : Math.max(0, Math.min(zoomLevels.length - 1, zoom + (i === 1 ? 1 : -1)))
      plant.dataset.zoom = zoomLevels[zoom]
    }
  })
  new MutationObserver(() => {
    if (root.dataset.mode === 'problem') {
      filter.value = ''
      filterRows()
      expand(faultIndex)
    }
    plant.dataset.zoom = zoomLevels[zoom = 1]
  }).observe(root, { attributes: true, attributeFilter: ['data-mode'] })
  expand(faultIndex)
}
