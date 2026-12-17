// The field pack shows the gear as the keeper sees it. Present common
// supplies and personal equipment separately, including later upgrades.
import {blends,teaOf,repaired} from './works.js'
import {runeNames,runeOf} from './sim.js'
import {icon} from './icons.js'

const uses=[
 'Wide flares shatter chilled foes for extra damage.',
 'Chill foes for 3 seconds. An Ember flare shatters them.',
 'Hits heal 1. A sword finisher heals nearby friends for 4.',
 'A direct flare hit draws small foes in and catches bolts.'
]
const hue=['#ffb964','#8ae6ff','#bcf08c','#d2aaef']
const stat=(key,label,level)=>'<span>'+icon(key)+label+' '+level+'</span>'
export function cargo(p,id){
 const rune=runeOf(p,id)
 const numbers=stat('sword',p.steel===7?'Tide steel':'Blade',p.arms)+stat('heart','Coat',p.coat)+stat('flare','Lens',p.glass)
 const notes=[]
 if(p.plot.doses[id])notes.push(['Tide tea ×'+p.plot.doses[id],'All infusions'])
 else if(repaired(p,2))notes.push(['Infusion',blends[teaOf(p,id)][0]])
 if(p.prism)notes.push(['Storm lens','Triple flare'])
 if(p.gems&1)notes.push(['Sunstone','Stronger flasks'])
 if(p.gems&2)notes.push(['Moonstone','Faster recharge'])
 const effects=notes.map(([name,bonus])=>'<div><span>'+name+'</span>'+bonus+'</div>').join('')
 return '<div class="cargo"><canvas width="168" height="74" class="wharf" aria-label="Keeper and equipment on the wharf"></canvas>'+
   '<div class="stores">'+p.scrap+' brass · '+p.herbs+' tidewort · '+p.fish+' fish</div>'+
   '<div class="equipment">'+numbers+'</div>'+
   '<div class="kills">'+p.open.length+' / 9 caches found · '+p.kills+' foes felled</div>'+
   (effects?'<div class="augments">'+effects+'</div>':'')+
   '<div class="runeLine"><span style="color:'+hue[rune]+'">'+runeNames[rune]+' charm</span> · '+uses[rune]+'</div></div>'
}
