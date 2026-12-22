import type { Slot, PAGES } from './director'
import { dashboard } from './pages/p1-dashboard'
import { mountMonitor, updateDevice } from './pages/p2-monitor'
import { mountCalendar } from './pages/p3-calendar'
import { mountOrders, tabs, type OrderTab } from './pages/p4-orders'

import { mountEquipment } from './pages/p5-equipment'
import { mountUsers } from './pages/p6-users'
import { mountTodo } from './pages/p7-todo'

type Page = typeof PAGES[keyof typeof PAGES]
const links = ['首页', '设备状态监测', '生产日历', ...tabs, '设备管理', '用户管理', '待办事项']
const routes: Record<string, Slot | 'todo'> = {
  首页: 'overview', 设备状态监测: 'process', 生产日历: 'usecase',
  故障工单: 'workflow', 点检工单: 'workflow', 维护工单: 'workflow',
  设备管理: 'closing', 用户管理: 'permission', 待办事项: 'todo',
}
const icons = [
  'M3 10 12 3l9 7v11h-7v-7h-4v7H3Z',
  'M2 4h20v14H2ZM8 21h8M5 12h4l2-5 3 8 2-3h3',
  'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18M7 14h2m3 0h2m-7 3h2',
  'M5 3h14v18H5ZM12 7v6m0 3v1',
  'M5 3h14v18H5ZM8 12l3 3 5-6',
  'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h4',
  'M3 4h18v6H3Zm0 10h18v6H3ZM7 7h1m-1 10h1',
  'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
  'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
]

export function mountFrame(go: (key: Slot | 'todo') => void) {
  const frame = document.querySelector<HTMLElement>('#app-frame')!
  const stage = frame.parentElement!
  const pages = frame.querySelector<HTMLElement>('.pages')!
  frame.insertAdjacentHTML('afterbegin', `
    <header class="tab-bar">
      <svg viewBox="0 0 40 20" aria-hidden="true"><path d="M1 5h12l8 10h18M1 15h12L21 5h18"/></svg>
      <b>烘干设备智能协同</b><span></span>
    </header>
    <nav aria-label="系统导航">${links.map((label, i) =>
      `<button data-link="${label}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>
        ${label}</button>`).join('')}</nav>
    <div class="status-bar"><span>当前用户　陈立</span><time>14:22</time><span class="state ok">在线</span></div>`)
  pages.insertAdjacentHTML('beforeend', `
    <section class="app-page dashboard" data-page="dashboard">${dashboard()}</section>
    <section class="app-page calendar" data-page="calendar"></section>
    <section class="app-page orders" data-page="orders"></section>
    <section class="app-page orders" data-page="equipment"></section>
    <section class="app-page orders" data-page="users"></section>
    <section class="app-page orders" data-page="todo"></section>`)
  const buttons = frame.querySelectorAll<HTMLButtonElement>('nav button')
  const panels = pages.querySelectorAll<HTMLElement>('.app-page')
  const title = frame.querySelector<HTMLElement>('.tab-bar span')!
  let requested: OrderTab | undefined

  function highlight(label: string) {
    title.textContent = label
    buttons.forEach(button => {
      if (button.dataset.link === label) button.setAttribute('aria-current', 'page')
      else button.removeAttribute('aria-current')
    })
  }

  mountMonitor(pages.querySelector('.monitor')!)
  mountCalendar(pages.querySelector('.calendar')!)
  mountEquipment(pages.querySelector('[data-page="equipment"]')!)
  mountUsers(pages.querySelector('[data-page="users"]')!)
  mountTodo(pages.querySelector('[data-page="todo"]')!)
  const renderOrders = mountOrders(pages.querySelector('[data-page="orders"]')!, selectTab)
  function selectTab(tab: OrderTab) {
    highlight(tab)
    renderOrders(tab)
  }

  buttons.forEach(button => button.addEventListener('click', () => {
    const label = button.dataset.link!
    const scene = routes[label]
    requested = tabs.find(tab => tab === label)
    go(scene)
  }))

  function resize() {
    const scale = Math.min(1, stage.clientWidth / frame.offsetWidth, stage.clientHeight / frame.offsetHeight)
    frame.style.transform = `scale(${scale})`
  }
  new ResizeObserver(resize).observe(stage)
  resize()

  return (key: Slot, page: Page, mode: string) => {
    frame.dataset.scene = key
    panels.forEach(panel => {
      const selected = panel.dataset.page === page
      if (selected) panel.dataset.mode = mode
      panel.inert = !selected
      panel.classList.toggle('active', selected)
    })
    if (page === 'orders') selectTab(requested ?? tabs[0])
    else highlight({ dashboard: '首页', monitor: '设备状态监测', calendar: '生产日历', equipment: '设备管理', users: '用户管理', todo: '待办事项' }[page])
    requested = undefined
    if (page === 'monitor' && document.body.classList.contains('no-webgl')) {
      pages.querySelectorAll('.equipment tbody tr').forEach((_, i) => updateDevice(i, false, mode === 'problem'))
    }
  }
}
