import {hint,grid,chambers,room} from './depths.js'
import {target,near,narratives,available,labels,trialHelp} from './game.js'
import {crossing,nearby,sites,bridges,roads,bank,walkable,dist} from './world.js'
export function observe(g,p,menu,o){
 let s=g.s,a=near(g,p),e=g.event,objective=target(s)
 let data={player:p,players:g.players,world:s,objective,waypoint:(!e&&crossing(p,objective))||hint(s.depth,p,objective),near:a&&{...a,label:labels[a.type]},enemies:g.foes,shots:g.shots,trial:e,nearby:nearby(p.x,p.y,350).filter(a=>a.r||available(s,a)),menu:menu.page,actions:[...document.querySelectorAll('#screen button:enabled')].map(e=>[e.dataset.action,e.textContent]),message:o.note,mainStoryCompleted:!!s.ending}
 return structuredClone(data)
}
export function tools(read,run){
 window.emberwake=Object.freeze({
 read,run,walkable,world:()=>structuredClone({sites,bridges,roads,depths:grid.map((g,i)=>g&&{rooms:g.links.map((links,n)=>({...room(i,n),links})),chambers:chambers[i]})}),
 choose(action){[...document.querySelectorAll('button:enabled')].find(e=>e.dataset.action==action)?.click()}
 })
}
