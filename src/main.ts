import { initDirector } from './director'
import { createStage } from './scene/stage'
import { createFactory } from './scene/factory'

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!
const stage = createStage(canvas)
if (stage) stage.onFrame(createFactory(stage.scene))
else document.body.classList.add('no-webgl')

initDirector(pose => stage?.setCamera(pose))
if (!stage) canvas.remove()
