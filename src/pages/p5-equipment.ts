const groups = [
  {
    label: '设备类型', columns: ['类型编号', '类型名称', '描述'],
    rows: [
      ['LX-01', '烘房', '车身漆膜加热与固化'],
      ['LX-02', '输送链', '输送车身并控制节拍'],
      ['LX-03', 'AGV', '车间物料自动转运'],
      ['LX-04', '点检仪', '设备运行参数采集'],
      ['LX-05', '温湿度传感器', '采集烘房温湿度'],
      ['LX-06', '监控摄像头', '监测进出料区域'],
    ],
  },
  {
    label: '设备信息', columns: ['设备号', '所在产线', '设备类型', '状态'],
    rows: [
      ['HH-01-01', '01线', '烘房', '空闲'], ['HH-02-01', '01线', '烘房', '故障'],
      ['HH-03-02', '02线', '烘房', '工作'], ['HH-04-02', '02线', '烘房', '空闲'],
      ['HH-05-03', '03线', '烘房', '工作'], ['HH-06-03', '03线', '烘房', '维修'],
      ['HH-07-04', '04线', '烘房', '空闲'], ['HH-08-04', '04线', '烘房', '工作'],
      ['SS-01-01', '01线', '输送链', '工作'], ['AG-01-02', '02线', 'AGV', '工作'],
    ],
  },
  {
    label: '供应商', columns: ['编号', '名称', '联系人', '电话'],
    rows: [
      ['GY-01', '华东热工', '王工', '138****1021'], ['GY-02', '恒通输送', '李工', '138****2032'],
      ['GY-03', '智行物流', '张工', '138****3043'], ['GY-04', '精测仪表', '刘工', '138****4054'],
      ['GY-05', '远景安防', '陈工', '138****5065'],
    ],
  },
  {
    label: '车间信息', columns: ['车间名', '温度', '湿度', '焓值', '经纬度'],
    rows: [
      ['一车间', '26℃', '46%RH', '51 kJ/kg', '120.31, 31.57'],
      ['二车间', '27℃', '48%RH', '55 kJ/kg', '120.32, 31.57'],
      ['三车间', '25℃', '52%RH', '52 kJ/kg', '120.32, 31.58'],
    ],
  },
]
const tones: Record<string, string> = { 空闲: 'ok', 工作: 'warn', 故障: 'bad', 维修: 'repair' }

export function listShell(root: HTMLElement, title: string, columns: string[], tools = '', tabs = '') {
  root.innerHTML = `<section class="order-list">
    <h3>${title}</h3><div class="tabs">${tabs}</div>
    <form class="filters"><input type="search" aria-label="搜索${title}" placeholder="搜索${title}">
      <button class="btn">查询</button><button class="btn" type="reset">重置</button></form>
    <div class="actions">${tools}</div>
    <table class="data-table"><thead><tr>${columns.map(label => `<th>${label}</th>`).join('')}<th>操作</th></tr></thead>
      <tbody></tbody></table>
    <div class="pager"><span></span><button class="btn" disabled>10 条/页 ﹀</button>
      <div><button disabled>‹</button><button aria-current="page">1</button><button disabled>›</button></div>
    </div></section><aside class="drawer" hidden></aside>`
  const form = root.querySelector('form')!
  const search = form.querySelector('input')!
  const body = root.querySelector('tbody')!
  const drawer = root.querySelector<HTMLElement>('.drawer')!
  const count = root.querySelector('.pager span')!
  function render(rows: string[]) {
    count.textContent = `共 ${rows.length} 条`
    body.innerHTML = rows.join('') || `<tr><td colspan="${columns.length + 1}">暂无匹配记录</td></tr>`
  }
  function filter(refresh: (text: string) => void) {
    const run = () => refresh(search.value.trim().toLowerCase())
    form.onsubmit = event => { event.preventDefault(); run() }
    form.onreset = () => refresh('')
    search.oninput = run
    run()
  }
  function edit(name: string, fields: string) {
    drawer.innerHTML = `<header><h3>${name}</h3><button aria-label="关闭抽屉">×</button></header>
      <form>${fields}<div class="drawer-actions"><button class="btn" type="button">取消</button>
      <button class="btn primary">保存</button></div></form>`
    drawer.hidden = false
    const close = () => { drawer.hidden = true }
    drawer.querySelectorAll('header button, button[type=button]').forEach(button => button.addEventListener('click', close))
    drawer.querySelector('form')!.onsubmit = event => { event.preventDefault(); close() }
    drawer.onkeydown = event => { if (event.key === 'Escape') close() }
    drawer.querySelector('input')?.focus({ preventScroll: true })
  }
  return { body, render, filter, edit }
}

export function mountEquipment(root: HTMLElement, index = 0) {
  const group = groups[index]
  const selected = new Set<string[]>()
  const { body, render, filter, edit } = listShell(root, '设备管理',
    ['<input type="checkbox" aria-label="全选本页">', ...group.columns],
    `<button class="btn primary">＋ 新增</button><button class="btn" disabled>批量删除</button><output></output>
      <div class="confirm panel" role="alertdialog" aria-label="批量删除" hidden>
        <p></p><button class="btn">取消</button><button class="btn primary">确认删除</button></div>`,
    groups.map((item, i) => `<button aria-pressed="${index === i}">${item.label}</button>`).join(''))
  const all = root.querySelector<HTMLInputElement>('thead input')!
  const [add, remove, cancel, accept] = root.querySelectorAll<HTMLButtonElement>('.actions button')
  const dialog = root.querySelector<HTMLElement>('.confirm')!
  let rows: string[][] = []
  let query = ''

  function refresh(text: string) {
    query = text
    dialog.hidden = true
    selected.clear()
    rows = group.rows.filter(row => row.join(' ').toLowerCase().includes(query))
    render(rows.map(row => `<tr><td><input type="checkbox" aria-label="选择 ${row[0]}"></td>
      ${row.map((value, col) => `<td>${tones[value] ? `<span class="state ${tones[value]}">${value}</span>`
        : col === 0 && index !== 3 ? `<code>${value}</code>` : value}</td>`).join('')}
      <td><button>编辑</button></td></tr>`))
    sync()
  }
  function sync() {
    dialog.hidden = true
    body.querySelectorAll('input').forEach((box, i) => {
      box.checked = selected.has(rows[i])
      box.closest('tr')!.classList.toggle('checked', box.checked)
    })
    all.disabled = !rows.length
    all.checked = !!rows.length && selected.size === rows.length
    all.indeterminate = !!selected.size && !all.checked
    remove.disabled = !selected.size
    root.querySelector('output')!.textContent = `已选 ${selected.size} 项`
  }
  function open(row?: string[]) {
    dialog.hidden = true
    edit((row ? '编辑' : '新增') + group.label, group.columns.map((label, i) =>
      `<label>${label}<input name="field-${i}" value="${row?.[i] ?? ''}"></label>`).join(''))
  }
  root.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((button, i) => {
    button.onclick = () => mountEquipment(root, i)
  })
  filter(refresh)
  all.onchange = () => {
    selected.clear()
    if (all.checked) rows.forEach(row => selected.add(row))
    sync()
  }
  body.onclick = event => {
    const target = event.target as HTMLElement
    const row = rows[target.closest('tr')!.sectionRowIndex]
    if (target instanceof HTMLInputElement) {
      if (target.checked) selected.add(row)
      else selected.delete(row)
      sync()
    } else if (target.closest('button')) open(row)
  }
  add.onclick = () => open()
  remove.onclick = () => {
    dialog.querySelector('p')!.textContent = `确认删除选中的 ${selected.size} 条记录？`
    dialog.hidden = false
    cancel.focus({ preventScroll: true })
  }
  cancel.onclick = () => { dialog.hidden = true }
  dialog.onkeydown = event => { if (event.key === 'Escape') dialog.hidden = true }
  accept.onclick = () => {
    group.rows = group.rows.filter(row => !selected.has(row))
    refresh(query)
  }
}
