export const tabs = ['故障工单', '点检工单', '维护工单'] as const
export type OrderTab = typeof tabs[number]
export const today = '2022-12-08'
export const machines = ['HH-01-01', 'HH-02-01', 'HH-03-02', 'HH-04-02',
  'HH-05-03', 'HH-06-03', 'HH-07-04', 'HH-08-04']
const owners = ['王工', '李工', '张工', '赵工']
const states = ['待认领', '处理中', '已完成']
const tones = ['bad', 'warn', 'ok']
const steps = ['发起工单', '认领工单', '现场处理', '完成验收']
const offsets = [0, 2, 4, 6]
const descriptions = ['温度异常', '检查温度传感器', '清理循环风道']
const pageSize = 10
const count = 36
const seed = [1, 0, 2, 3, 4, 5, 6, 7, 1, 2]
const progress = [1, 2, 0, 1, 2, 2, 0, 0, 1, 2]
const pad = (n: number) => String(n).padStart(2, '0')
const format = (n: number) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`
const orderId = (n: number) => `GZ-${today.replace(/-/g, '')}-${String(n).padStart(3, '0')}`
export const machineName = (index: number) => `${pad(index + 1)}号烘房`

export const orders = tabs.flatMap((tab, kind) => Array.from({ length: count }, (_, i) => ({
  id: orderId(i * tabs.length + kind + 1), tab, device: seed[i % seed.length],
  owner: owners[i % owners.length], status: progress[i % progress.length],
  start: 14 * 60 + 16 - i * 4 - kind, description: descriptions[kind],
})))
type Order = typeof orders[number]
let serial = orders.length
let requested = ''

export function openOrder(id = '') {
  const tab = orders.find(item => item.id === id)?.tab ?? tabs[0]
  requested = id
  document.querySelector<HTMLButtonElement>(`nav [data-link="${tab}"]`)?.click()
}

export function status(n: number) {
  return `<span class="state ${tones[n]}">${states[n]}</span>`
}

export function orderCells(item: Order, detailed = false) {
  const id = detailed ? `<button data-action="detail"><code>${item.id}</code></button>` : `<code>${item.id}</code>`
  return `<td>${id}</td><td>${item.tab.slice(0, -2)}</td>
    <td title="${machines[item.device]}">${machineName(item.device)}</td><td>${status(item.status)}</td>
    ${detailed ? `<td>${item.owner}</td>` : ''}<td><time>${format(item.start)}</time></td>`
}

function options(items: string[], selected = 0) {
  return items.map((label, i) =>
    `<option value="${i}" ${i === selected ? 'selected' : ''}>${label}</option>`).join('')
}

function timeline(item: Order) {
  const done = [1, 3, 4][item.status]
  const worker = item.owner === owners[0] ? owners[1] : owners[0]
  return `<h4>处置记录</h4><ol class="timeline">${steps.map((action, i) =>
    `<li class="${i < done ? '' : 'pending'}"><time>${i < done ? format(item.start + offsets[i]) : '--:--'}</time>
      <span>${i < done ? (i === 0 || i === steps.length - 1 ? item.owner : worker) : '待办'}</span>
      <span>${action}</span></li>`).join('')}</ol>`
}

export function mountOrders(root: HTMLElement, select: (tab: OrderTab) => void) {
  root.innerHTML = `<section class="order-list">
    <h3>工单中心</h3>
    <div class="tabs">${tabs.map(tab => `<button>${tab}</button>`).join('')}</div>
    <form class="filters">
      <input type="search" aria-label="工单号或设备" placeholder="工单号 / 设备">
      <select aria-label="工单状态"><option value="">全部状态</option>${options(states, -1)}</select>
      <button class="btn primary">查询</button><button class="btn" type="reset">重置</button>
    </form>
    <div class="actions"><button class="btn primary" data-action="new">＋ 新增工单</button>
      <button class="btn" data-action="batch">批量删除</button><output></output></div>
    <table class="data-table"><thead><tr><th><input type="checkbox" aria-label="全选本页"></th>
      <th>工单号</th><th>类型</th><th>设备</th><th>状态</th><th>发起人</th><th>发起时间</th><th>操作</th>
    </tr></thead><tbody></tbody></table>
    <div class="pager"><span></span><button class="btn" disabled>10 条/页 ﹀</button>
      <div><button disabled>‹</button><button aria-current="page">1</button><button disabled>2</button>
      <button disabled>3</button><span>…</span><button disabled>4</button><button disabled>›</button></div></div>
    <div class="confirm panel" role="alertdialog" aria-label="确认删除" hidden>
      <p></p><button class="btn" data-action="cancel">取消</button>
      <button class="btn primary" data-action="confirm">确认删除</button></div>
  </section><aside class="drawer" aria-label="工单抽屉" hidden></aside>`
  const form = root.querySelector('form')!
  const search = form.querySelector('input')!
  const filter = form.querySelector('select')!
  const body = root.querySelector('tbody')!
  const all = root.querySelector<HTMLInputElement>('thead input')!
  const drawer = root.querySelector<HTMLElement>('.drawer')!
  const confirm = root.querySelector<HTMLElement>('.confirm')!
  const buttons = root.querySelectorAll('.tabs button')
  const selected = new Set<string>()
  let tab: OrderTab = tabs[0]
  let rows: Order[] = []
  let query = '', state = ''
  let pending: string[] = []
  let current: Order | undefined

  function checks() {
    body.querySelectorAll('input').forEach((box, i) => {
      box.checked = selected.has(rows[i].id)
      box.closest('tr')!.classList.toggle('checked', box.checked)
    })
    all.disabled = !rows.length
    all.checked = !!rows.length && selected.size === rows.length
    all.indeterminate = !!selected.size && !all.checked
    root.querySelector('output')!.textContent = `已选 ${selected.size} 项`
    root.querySelector<HTMLButtonElement>('[data-action=batch]')!.disabled = !selected.size
  }

  function render() {
    confirm.hidden = true
    const found = orders.filter(item => item.tab === tab && (state === '' || item.status === Number(state))
      && [item.id, machines[item.device], machineName(item.device)].some(s => s.includes(query)))
    rows = found.slice(0, pageSize)
    for (const id of selected) if (!rows.some(item => item.id === id)) selected.delete(id)
    root.querySelector('.pager span')!.textContent = `共 ${found.length} 条`
    body.innerHTML = rows.map(item => `<tr data-id="${item.id}">
      <td><input type="checkbox" aria-label="选择 ${item.id}"></td>${orderCells(item, true)}
      <td><button data-action="edit">编辑</button><button data-action="delete">删除</button></td>
      </tr>`).join('') || '<tr><td colspan="8">暂无匹配工单</td></tr>'
    checks()
  }

  function close() {
    drawer.hidden = true
    current = undefined
  }

  function show(item?: Order, edit = false) {
    current = item
    const title = !item ? '新增工单' : edit ? '编辑工单' : '工单详情'
    drawer.hidden = false
    drawer.innerHTML = `<header><h3>${title}</h3><button aria-label="关闭抽屉" data-action="close">×</button></header>`
    if (item && !edit) {
      drawer.insertAdjacentHTML('beforeend', `<div class="order-id"><b>${item.id}</b>${status(item.status)}</div>
        <dl class="fields"><dt>工单类型</dt><dd>${tab.slice(0, -2)}</dd>
          <dt>设备名称</dt><dd>${machineName(item.device)} · ${machines[item.device]}</dd>
          <dt>所属产线</dt><dd>${machines[item.device].slice(-2)}线</dd>
          <dt>发起人</dt><dd>${item.owner}</dd><dt>发起时间</dt><dd>${today}　${format(item.start)}</dd>
          <dt>${tab.slice(0, -2)}描述</dt><dd class="description"></dd></dl>${timeline(item)}
        <div class="drawer-actions"><button class="btn" data-action="close">关闭</button>
          <button class="btn primary" data-action="edit">编辑工单</button></div>`)
      drawer.querySelector('.description')!.textContent = item.description
      return
    }
    drawer.insertAdjacentHTML('beforeend', `<form>
      <label>工单号<input readonly value="${item?.id ?? orderId(serial + 1)}"></label>
      <label>工单类型<select name="kind">${options([...tabs], tabs.indexOf(tab))}</select></label>
      <label>设备<select name="device">${options(machines.map((m, i) => `${m}  ${machineName(i)}`), item?.device)}</select></label>
      <label>发起人<select name="owner">${options(owners, item ? owners.indexOf(item.owner) : 0)}</select></label>
      <label>状态<select name="status">${options(states, item?.status)}</select></label>
      <label>发起时间<input readonly value="${today}  ${format(item?.start ?? 14 * 60 + 22)}"></label>
      <label>工单描述<textarea required maxlength="100" name="description" rows="3"></textarea></label>
      <div class="drawer-actions"><button type="button" class="btn" data-action="close">取消</button>
        <button class="btn primary">保存</button></div></form>`)
    const editor = drawer.querySelector('form')!
    const note = editor.querySelector('textarea')!
    note.value = item?.description ?? ''
    editor.onsubmit = event => {
      event.preventDefault()
      if (!note.value.trim()) { note.value = ''; note.reportValidity(); return }
      const data = new FormData(editor)
      const saved = {
        id: item?.id ?? orderId(++serial), tab: tabs[Number(data.get('kind'))],
        owner: owners[Number(data.get('owner'))], device: Number(data.get('device')),
        status: Number(data.get('status')), start: item?.start ?? 14 * 60 + 22,
        description: note.value.trim(),
      }
      if (item) orders.splice(orders.indexOf(item), 1)
      orders.unshift(saved)
      requested = saved.id
      select(saved.tab)
      root.dispatchEvent(new Event('orderschange', { bubbles: true }))
    }
  }

  function apply() {
    query = search.value.trim().toUpperCase()
    state = filter.value
    selected.clear()
    close()
    render()
  }
  form.onsubmit = event => { event.preventDefault(); apply() }
  form.onreset = () => { search.value = filter.value = ''; apply() }
  filter.onchange = apply
  buttons.forEach((button, i) => button.addEventListener('click', () => select(tabs[i])))
  all.onchange = () => {
    selected.clear()
    if (all.checked) rows.forEach(item => selected.add(item.id))
    checks()
  }
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    if (!confirm.hidden) confirm.hidden = true
    else close()
  })
  root.addEventListener('click', event => {
    const target = event.target as HTMLElement
    const row = target.closest<HTMLElement>('tr[data-id]')
    const item = rows.find(record => record.id === row?.dataset.id)
    const action = target.closest('button')?.dataset.action
    confirm.hidden = true
    if (item && target instanceof HTMLInputElement) {
      if (target.checked) selected.add(item.id)
      else selected.delete(item.id)
      checks()
    } else if (action === 'delete' || action === 'batch') {
      pending = item ? [item.id] : [...selected]
      confirm.querySelector('p')!.textContent = item ? '确认删除该工单？' : `确认删除选中的 ${pending.length} 条工单？`
      confirm.classList.toggle('above', !!row && row.offsetTop > body.offsetHeight / 2)
      ;(row?.lastElementChild ?? root.querySelector('.actions'))!.append(confirm)
      confirm.hidden = false
      confirm.querySelector('button')!.focus({ preventScroll: true })
    } else if (action === 'confirm') {
      for (const id of pending) {
        const index = orders.findIndex(record => record.id === id)
        if (index >= 0) orders.splice(index, 1)
      }
      if (current && pending.includes(current.id)) close()
      render()
      root.dispatchEvent(new Event('orderschange', { bubbles: true }))
    } else if (action === 'new') show()
    else if (action === 'close') close()
    else if (action === 'edit') show(item ?? current, true)
    else if (item && !target.closest('.confirm')) show(item)
  })

  return (next: OrderTab) => {
    tab = next
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(tabs[i] === tab)))
    form.reset()
    const item = orders.find(record => record.id === requested) ?? rows[0]
    requested = ''
    if (item) {
      selected.add(item.id)
      checks()
      show(item)
    }
  }
}
