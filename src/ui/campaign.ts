import { assetURL } from '../asset'
import type { Battle } from '../game/battle'
import type { Level } from '../game/level'
import { missions } from '../game/level'
import type { Profile } from '../profile'
import { icon } from './icons'

const objectives={
  train:{type:'Interdiction',par:55},
  rescue:{type:'Rescue',par:37},
  raid:{type:'Sabotage',par:35},
  capture:{type:'Capture',par:55},
  escort:{type:'Escort',par:45},
  armor:{type:'Siege',par:50},
}

export const scoreText = (n:number) => String(n).padStart(6,'0')
export function timeText(t:number) {
  return [Math.floor(t/60), Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':')
}

export function awards(level:Level,complete:boolean,time:number,veteran:boolean) {
  const kind=level.assignment.kind
  if(kind==='waves') return []
  const {par}=objectives[kind]
  return [
    {label:'Extract',earned:complete},
    {label:'Under '+timeText(par),earned:complete && time>0 && time<par},
    {label:'Veteran',earned:complete && veteran},
  ]
}

function stars(list:ReturnType<typeof awards>) {
  return '<span class="stars">'+list.map(a=>`<span class="${a.earned?'earned':''}" aria-label="${a.label}, ${a.earned?'earned':'unearned'}">${icon('star')}${a.label}</span>`).join('')+'</span>'
}

export function resultStars(b:Battle) {
  return stars(awards(b.level,b.state==='won',b.elapsed,b.mode==='veteran'))
}

export function photo(id:string) {
  return `<img src="${assetURL('art/sites/'+id+'.webp')}" width="848" height="300" alt="">`
}

export function campaign(profile:Profile) {
  let earned=0
  const rows=missions.map((create,index)=>{
    const level=create(), id=level.id, kind=level.assignment.kind
    if (kind==='waves') return ''
    const score=profile.records[id], time=profile.fastest[id]
    const list=awards(level,!!score,time,profile.veteran[id])
    earned+=list.filter(a=>a.earned).length
    return `<button class="mission" data-action="launch-${index}">
      <span class="recon">${photo(id)}
        <span class="number">0${index+1} / ${objectives[kind].type}</span>
        ${score?`<span class="personal">Best &nbsp;${scoreText(score)}${time?' • '+timeText(time):''}</span>`:''}
      </span>
      <span class="mission-title">${level.name}${icon('play')}</span>
      <span class="briefing">${level.briefing}</span>
      ${stars(list)}
    </button>`
  })
  return {tag:'Campaign &nbsp; / &nbsp; '+earned+' of '+missions.length*3+' stars',cards:'<div class="roster">'+rows.join('')+'</div>'}
}

export function advice(b:Battle) {
  if (b.exfil) return 'Stay in the landing circle for '+b.extractionTime+' seconds. Roll inside it to dodge incoming rounds.'
  if (b.train) {
    const {guns,remaining}=b.train
    if(!remaining) return 'All three guns were down. Take the medkits by the tracks and clear out the guards before you cross.'
    if(guns[1].car.kind==='railgun') return 'Gun B calls in artillery. Hit it with grenades and keep moving until the red circles disappear.'
    if(remaining===2 && b.support>=b.kit.requiredKills) return 'Line up with the tracks and call your airstrike along the train to hit both guns.'
    const tactic=guns[2].car.kind==='railgun'?'Step between the lines when gun C fires.':'Roll across gun A’s burst when the line turns yellow.'
    return tactic+' Each destroyed gun drops a medkit and a frag on your side of the tracks.'
  }
  if (b.support>=b.kit.requiredKills) return 'Your airstrike was ready. Aim through a group and use the jet to clear a path.'
  if (b.patrol) return 'Stay in the ring to revive each soldier. Step out to dodge incoming fire. Your team will cover you once they’re up.'
  if (b.armor) return 'Save grenades for the tank. Roll clear of the mortar rings and attack during the gaps between bursts.'
  if (b.waves) return 'Each supply drop restores health and refills your magazine. Spend your ammo and keep moving.'
  if (b.level.assignment.kind==='escort') return 'Stay beside the truck. Throw a grenade over it, then fire from the side of the road to finish the barricade.'
  if (b.level.assignment.kind==='capture') return 'Leave the ring to grab supplies if you need them. You keep all your uplink progress.'
  if (b.player.grenades===b.kit.capacity) return 'Throw a frag to knock out groups of guards behind cover. Your grenades won’t hurt you.'
  return 'Roll through incoming fire and break supply crates. A green medkit restores up to 35 health.'
}
