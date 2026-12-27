import { Stage } from './view/stage'
import { Battle } from './game/battle'
import { outpost } from './game/level'

const game = new Battle(outpost())
const stage = new Stage(document.querySelector('canvas')!, game)
void stage.init()
window.addEventListener('resize', () => {
  stage.resize()
  stage.render(0)
})
