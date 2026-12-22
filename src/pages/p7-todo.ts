import { listShell } from './p5-equipment'

const items = [
  ['02号烘房温度异常', '工单', 'GZ-20221208-001', '14:16'],
  ['确认点检计划', '日历', 'GZ-20221208-002', '14:15'],
  ['检查循环风道', '工单', 'GZ-20221208-003', '14:14'],
  ['确认设备告警通知', '系统', 'GZ-20221208-004', '14:12'],
  ['复核本周点检排期', '日历', 'GZ-20221208-005', '14:11'],
  ['确认维护人员安排', '工单', 'GZ-20221208-006', '14:10'],
  ['确认故障工单分配', '工单', 'GZ-20221208-007', '14:08'],
  ['点检任务到期提醒', '系统', 'GZ-20221208-008', '14:07'],
].map(([title, type, order, time]) => ({ title, type, order, time, read: false }))

export function mountTodo(root: HTMLElement) {
  const { body, filter, render } = listShell(root, '待办事项', ['事项', '类型', '关联单号', '发起时间', '状态'])
  filter(text => {
    const matches = items.filter(item => [item.title, item.type, item.order, item.time].join(' ').toLowerCase().includes(text))
    render(matches.map(item => `<tr><td>${item.title}</td><td>${item.type}</td>
      <td><code>${item.order}</code></td><td><time>${item.time}</time></td>
      <td><span class="state ${item.read ? 'ok' : 'repair'}">${item.read ? '已读' : '待处理'}</span></td>
      <td><button data-order="${item.order}" ${item.read ? 'disabled' : ''}>${item.read ? '已确认' : '确认'}</button></td></tr>`))
  })
  body.onclick = event => {
    const button = (event.target as Element).closest('button')
    if (!button) return
    const item = items.find(entry => entry.order === button.dataset.order)!
    item.read = true
    const state = button.closest('tr')!.querySelector('.state')!
    state.classList.replace('repair', 'ok')
    state.textContent = '已读'
    button.textContent = '已确认'
    button.disabled = true
  }
}
