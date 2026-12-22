import { mountFrame } from './app-frame'

export const PAGES = {
  overview: 'dashboard', process: 'monitor', roles: 'monitor', usecase: 'calendar',
  workflow: 'orders', dispatch: 'dashboard', permission: 'users', closing: 'equipment',
  todo: 'todo', hero: 'monitor', problem: 'monitor', model: 'monitor', close: 'dashboard',
} as const

export type SceneKey = keyof typeof PAGES
export type Slot = Exclude<SceneKey, 'hero' | 'problem' | 'model' | 'close' | 'todo'>
const slots: Slot[] = ['overview', 'process', 'roles', 'usecase', 'workflow', 'dispatch', 'permission', 'closing']
const modes: Partial<Record<Slot, string>> = { process: 'problem', roles: 'hero', dispatch: 'predict' }

let index = 0
export function getSceneIndex() {
  return index
}

export function initDirector(onScene: (key: SceneKey) => void) {
  const deck = document.querySelector<HTMLElement>('#deck')!
  const scenes = slots.map(key => deck.querySelector<HTMLElement>(`[data-scene="${key}"]`)!)
  const slider = document.querySelector<HTMLInputElement>('#position')!
  const title = document.querySelector<HTMLOutputElement>('#slider output')!
  const dots = document.querySelectorAll<HTMLButtonElement>('#slider button')
  const show = mountFrame(key => {
    if (key === 'todo') {
      show(slots[index], 'todo', 'todo')
      onScene('todo')
    } else jump(slots.indexOf(key))
  })

  function jump(next: number, replace = false) {
    index = Math.max(0, Math.min(next, slots.length - 1))
    const key = slots[index]
    const hash = `#/${key}`
    if (location.hash !== hash) {
      if (replace) history.replaceState(null, '', hash)
      else history.pushState(null, '', hash)
    }
    if (scenes[index].hidden) deck.scrollTop = 0
    scenes.forEach((scene, i) => {
      scene.hidden = i !== index
      dots[i].setAttribute('aria-pressed', String(i === index))
    })
    slider.valueAsNumber = index
    const label = dots[index].getAttribute('aria-label')!
    slider.setAttribute('aria-valuetext', label)
    title.value = label
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      title.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })
    }
    show(key, PAGES[key], modes[key] ?? key)
    onScene(key === 'process' ? 'problem' : key === 'roles' ? 'hero' : key)
  }

  function fromHash() {
    jump(slots.findIndex(key => location.hash === `#/${key}`), true)
  }
  dots.forEach((dot, i) => dot.onclick = () => jump(i))
  slider.oninput = () => jump(slider.valueAsNumber, true)
  window.addEventListener('hashchange', fromHash)
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    if ((event.target as Element)?.closest?.('select, textarea, input:not([type=range]), [contenteditable]')) return
    event.preventDefault()
    jump(index + (event.key === 'ArrowRight' ? 1 : -1))
  })
  fromHash()
}
