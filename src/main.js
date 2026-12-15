import {Z} from './world.js'
import {makeGame,tick} from './game.js'
import {render,resize,atlas} from './render.js'
import {fitHud,ui} from './ui.js'
let g=makeGame(),opts={shake:true},keys={}
function size(){resize();fitHud(false)}
onresize=size;size()
onkeydown=e=>keys[e.code]=true
onkeyup=e=>keys[e.code]=false
let last=0
function frame(t){
 let dt=Math.min(.05,(t-last)/1000);last=t
 let i={x:+!!keys.KeyD-!!keys.KeyA,y:+!!keys.KeyS-!!keys.KeyW,atk:keys.KeyJ,bow:keys.KeyK,pulse:keys.KeyQ,roll:keys.Space}
 tick(g,[i],dt)
 render(g,g.players[0],t/1000,opts);ui(g,g.players[0],t/1000,opts)
 requestAnimationFrame(frame)
}
await Promise.all([atlas.decode(),document.fonts.load('22px Pixel'),document.fonts.load('21px Title')])
requestAnimationFrame(frame)
