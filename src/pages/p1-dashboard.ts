import { openOrder, orderCells, orders, today } from './p4-orders'

const kpis = [
  ['产线', '4', '运行中 4 条'], ['设备', '24', '烘房 8 台'],
  ['今日任务', '18', '已完成 12 项'], ['在线率', '96%', '在线 23 台'],
]
const shifts = [
  { label: '白班', tasks: [5, 3, 6, 4], complete: 12 },
  { label: '夜班', tasks: [3, 2, 5, 2], complete: 0 },
]
const distribution = [
  ['空闲', 16, 'ok'], ['工作', 6, 'warn'], ['故障', 1, 'bad'], ['维修', 1, 'repair'],
] as const
const ticks = [7, 6, 5, 4, 3, 2, 1, 0]
const recent = 8

export function dashboard() {
  queueMicrotask(() => {
    const root = document.querySelector<HTMLElement>('.dashboard')!
    const shift = root.querySelector<HTMLSelectElement>('.shift')!
    const table = root.querySelector('tbody')!
    function refresh() {
      const data = shifts[shift.selectedIndex]
      const tasks = data.tasks.reduce((sum, n) => sum + n, 0)
      root.querySelector('.kpis')!.innerHTML = kpis.map(([label, value, note], i) =>
        `<div class="panel"><strong>${label}</strong><b>${i === 2 ? tasks : value}</b>
          <span>${i === 2 ? `已完成 ${data.complete} 项` : note}</span></div>`).join('')
      root.querySelector('.bars')!.innerHTML = data.tasks.map((n, i) =>
        `<div data-count="${n}"><b>${n}</b><span>0${i + 1}线</span></div>`).join('')
      table.innerHTML = orders.slice(0, recent).map(item =>
        `<tr data-id="${item.id}">${orderCells(item)}</tr>`).join('')
    }
    shift.onchange = refresh
    document.addEventListener('orderschange', refresh)
    root.querySelector('button')!.onclick = () => openOrder()
    table.onclick = event => {
      const id = (event.target as Element).closest('tr')?.dataset.id
      if (id) openOrder(id)
    }
    refresh()
  })
  return `<header class="page-head"><h3>生产概览</h3>
      <select aria-label="看板日期"><option>${today}</option></select>
      <select class="shift" aria-label="班次">${shifts.map(s => `<option>${s.label}</option>`).join('')}</select></header>
    <div class="kpis"></div>
    <div class="dashboard-main">
      <section class="panel chart"><h4>各产线今日任务</h4>
        <aside class="prediction">
          <div class="ring"><b>38</b>min</div>
          <div><strong>预测开机 · 模拟</strong><p>建议 <time>14:22</time>　预计省电 <b>12%</b></p></div>
        </aside>
        <div class="plot"><div class="ticks">${ticks.map(n => `<span>${n}</span>`).join('')}</div>
          <div class="bars"></div></div>
      </section>
      <section class="panel recent"><h4>工单列表<button>查看全部</button></h4>
        <table class="data-table"><thead><tr>
          <th>工单号</th><th>类型</th><th>设备</th><th>状态</th><th>时间</th>
        </tr></thead><tbody></tbody></table>
      </section>
    </div>
    <section class="panel distribution"><h4>设备状态分布</h4>
      <div>${distribution.map(([name, count, tone]) =>
        `<span class="state ${tone}">${name} <b>${count}</b></span>`).join('')}</div>
      <div class="segments" aria-hidden="true">${distribution.map(([, count, tone]) =>
        `<i class="${tone}"></i>`.repeat(count)).join('')}</div>
    </section>`
}
