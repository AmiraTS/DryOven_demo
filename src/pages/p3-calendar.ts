import { machineName, machines, openOrder, orders, status, today } from './p4-orders'

const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const views = ['月', '周', '日']
const types = ['生产', '点检', '故障', '维护']
const tones = ['production', 'ok', 'bad', 'repair']
const slots = ['08:00', '10:30', '14:00', '16:30']
const schedule = [
  ['01', '0', '', '03', '0', '', ''],
  ['0', '10', '0', '2', '', '', ''],
  ['', '30', '1', '0', '0', '', ''],
  ['0', '2', '0', '13', '', '', ''],
  ['0', '0', '03', '', '', '', ''],
  ['', '', '20', '0', '1', '', ''],
  ['', '01', '0', '', '3', '', '0'],
  ['0', '0', '', '0', '0201', '', '0'],
]
const limit = 3
const base = new Date(today + 'T12:00:00')
const monday = new Date(base)
monday.setDate(base.getDate() - (base.getDay() + 6) % 7)
const pad = (n: number) => String(n).padStart(2, '0')
const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
let serial = 1
const tasks = schedule.flatMap((week, device) => week.flatMap((cell, day) =>
  Array.from(cell, (kind, i) => {
    const main = device === 1 && day === 3
    const id = main ? '001' : String(++serial).padStart(3, '0')
    const date = new Date(monday)
    date.setDate(date.getDate() + day)
    return { device, day, date: dateKey(date), id, type: Number(kind), time: main ? '14:16' : slots[i] }
  })))
type Task = typeof tasks[number]

export function mountCalendar(root: HTMLElement) {
  root.innerHTML = `<header class="page-head"><h3>生产日历</h3>
      <select aria-label="任务类型"><option value="">本周任务 ${tasks.length}</option>
        ${types.map((name, i) => `<option value="${i}">${name}</option>`).join('')}</select>
      <select aria-label="日历产线"><option value="">全部产线</option>
        ${[...new Set(machines.map(id => id.slice(-2)))].map(line =>
          `<option value="${line}">${line}线</option>`).join('')}</select></header>
    <div class="week-tools"><button class="btn">今天</button>
      <div class="switch"><button aria-label="上一期">‹</button><button aria-label="下一期">›</button></div>
      <b></b><div class="switch">${views.map(view => `<button>${view}</button>`).join('')}</div>
      <div class="legend">${types.map((name, i) => `<span class="${tones[i]}">${name}</span>`).join('')}</div></div>
    <div class="calendar-body"><table class="week"></table>
      <aside class="task-detail panel" role="dialog" aria-label="任务详情" hidden></aside></div>`
  const [type, line] = root.querySelectorAll('select')
  const tools = root.querySelectorAll<HTMLButtonElement>('.week-tools button')
  const table = root.querySelector('table')!
  const detail = root.querySelector<HTMLElement>('.task-detail')!
  const cursor = new Date(base)
  let view = 1
  let selected: HTMLButtonElement | undefined
  let groups: Task[][] = []

  function hide() {
    selected?.removeAttribute('aria-pressed')
    selected = undefined
    detail.hidden = true
  }

  function show(button: HTMLButtonElement, index = 0) {
    hide()
    selected = button
    selected.setAttribute('aria-pressed', 'true')
    const group = groups[Number(button.dataset.group)]
    const task = group[index]
    const id = `GZ-${task.date.replace(/-/g, '')}-${task.id}`
    const order = orders.find(item => item.id === id && item.device === task.device && item.tab === types[task.type] + '工单')
    detail.hidden = false
    detail.classList.toggle('left', button.closest('td')!.cellIndex > 5 && view !== 2)
    detail.innerHTML = `<header><h4>任务详情</h4><button aria-label="关闭任务详情">×</button></header>
      ${group.length > 1 ? `<select aria-label="选择任务">${group.map((entry, i) =>
        `<option ${i === index ? 'selected' : ''}>${entry.id}　${types[entry.type]}　${entry.time}</option>`).join('')}</select>` : ''}
      <dl class="fields"><dt>工单号</dt><dd><code>${id}</code></dd>
        <dt>任务类型</dt><dd><span class="state ${tones[task.type]}">${types[task.type]}</span></dd>
        <dt>设备</dt><dd>${machineName(task.device)}</dd><dt>时间</dt><dd>${task.time}</dd>
        <dt>负责人</dt><dd>${order?.owner ?? '王工'}</dd><dt>状态</dt><dd>${status(order?.status ?? 0)}</dd></dl>
      <details open><summary>处置记录</summary><p>${task.time}　${order?.owner ?? '王工'}　${order ? '发起工单' : '排入计划'}</p></details>
      ${order ? '<button class="btn">查看工单</button>' : ''}`
    detail.querySelector('button')!.onclick = hide
    const picker = detail.querySelector('select')
    if (picker) picker.onchange = () => show(button, picker.selectedIndex)
    const link = detail.querySelector<HTMLButtonElement>('.btn')
    if (link) link.onclick = () => openOrder(id)
  }

  function cell(group: Task[], label: string) {
    const id = groups.push(group) - 1
    return `<button data-group="${id}" aria-label="${label} ${group.length} 项任务" ${group.length ? '' : 'disabled'}>
      ${group.slice(0, limit).map(task => `<code class="${tones[task.type]}">${task.id}</code>`).join('')}
      ${group.length > limit ? `<small>+${group.length - limit}</small>` : ''}</button>`
  }

  function render() {
    hide()
    groups = []
    const start = new Date(cursor)
    if (view === 0) start.setDate(1)
    if (view !== 2) start.setDate(start.getDate() - (start.getDay() + 6) % 7)
    const dates = Array.from({ length: [42, 7, 1][view] }, (_, i) => {
      const date = new Date(start)
      date.setDate(date.getDate() + i)
      return dateKey(date)
    })
    const visible = tasks.filter(task => dates.includes(task.date) && machines[task.device].endsWith(line.value)
      && (!type.value || Number(type.value) === task.type))
    type.options[0].textContent = `本${views[view]}任务 ${visible.length}`
    root.querySelector('.week-tools b')!.textContent = view === 1
      ? `${dates[0]} — ${dates[6].slice(5)}` : dateKey(cursor).slice(0, view === 0 ? 7 : 10)
    tools.forEach((tool, i) => {
      if (i >= 3) tool.setAttribute('aria-pressed', String(i - 3 === view))
    })
    table.classList.toggle('month', view === 0)
    if (view === 0) {
      table.innerHTML = `<thead><tr>${days.map(day => `<th>${day}</th>`).join('')}</tr></thead>
        <tbody>${Array.from({ length: 6 }, (_, i) => `<tr>${dates.slice(i * 7, i * 7 + 7).map(date =>
          `<td><b>${date.slice(-2)}</b>${cell(visible.filter(t => t.date === date), date)}</td>`).join('')}</tr>`).join('')}</tbody>`
    } else {
      table.innerHTML = `<thead><tr><th>设备</th>${dates.map((date, i) =>
        `<th class="${date === today ? 'today' : ''}">${days[view === 1 ? i : (start.getDay() + 6) % 7]} ${date.slice(5).replace('-', '/')}</th>`).join('')}</tr></thead>
        <tbody>${machines.map((machine, i) => !machine.endsWith(line.value) ? '' :
          `<tr><th>${machineName(i)}</th>${dates.map(date =>
            `<td>${cell(visible.filter(t => t.date === date && t.device === i), machineName(i) + date)}</td>`).join('')}</tr>`).join('')}</tbody>`
    }
  }

  tools.forEach((tool, i) => {
    tool.onclick = () => {
      const direction = i === 1 ? -1 : 1
      if (i === 0) cursor.setTime(base.getTime())
      else if (i >= 3) view = i - 3
      else if (view === 0) cursor.setMonth(cursor.getMonth() + direction, 1)
      else cursor.setDate(cursor.getDate() + direction * (view === 1 ? 7 : 1))
      render()
    }
  })
  line.onchange = type.onchange = render
  table.onclick = event => {
    const button = (event.target as Element).closest('button')
    if (button && !button.disabled && button !== selected) show(button)
    else hide()
  }
  root.addEventListener('keydown', event => { if (event.key === 'Escape') hide() })
  document.addEventListener('orderschange', () => { if (selected) show(selected) })
  render()
  show(table.querySelector<HTMLButtonElement>(`[data-group="${groups.findIndex(g => g.some(t => t.id === '001'))}"]`)!)
}
