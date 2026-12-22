import { listShell } from './p5-equipment'

const roles = ['车间主任', '设备主管', '设备操作员', '点检人员', '维护人员', '维修主管', '维修人员', '人事主管']
const names = ['王工', '李工', '张工', '刘工', '陈工', '王工', '李工', '张工']
const users = roles.map((role, i) => ({
  id: `U-${1001 + i}`, name: names[i], role, phone: `138****${2001 + i}`, active: i !== 6,
}))

export function mountUsers(root: HTMLElement) {
  const { body, filter, render, edit } = listShell(root, '用户管理',
    ['工号', '姓名', '角色', '联系电话', '状态'], '<button class="btn primary">＋ 新增</button>')
  filter(text => {
    const matches = users.filter(user =>
      [user.id, user.name, user.role, user.phone].join(' ').toLowerCase().includes(text))
    render(matches.map(user => `<tr><td><code>${user.id}</code></td><td>${user.name}</td>
      <td>${user.role}</td><td>${user.phone}</td>
      <td><span class="state ${user.active ? 'ok' : 'production'}">${user.active ? '启用' : '停用'}</span></td>
      <td><button data-user="${user.id}">编辑</button></td></tr>`))
  })
  function open(user?: typeof users[number]) {
    edit(user ? '编辑用户' : '新增用户', `<label>姓名<input name="name" value="${user?.name ?? ''}"></label>
      <label>角色<select name="role">${roles.map(role =>
        `<option ${role === user?.role ? 'selected' : ''}>${role}</option>`).join('')}</select></label>
      <label>联系电话<input name="phone" type="tel" value="${user?.phone ?? ''}"></label>`)
  }
  root.querySelector<HTMLButtonElement>('.actions button')!.onclick = () => open()
  body.onclick = event => {
    const id = (event.target as HTMLElement).closest('button')?.dataset.user
    if (id) open(users.find(user => user.id === id))
  }
}
