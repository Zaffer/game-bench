// Drive optional activities with the same actions available to a player.
// Route decisions depend only on the current journey, so retries need no quest flags.
import {sites,camps,villagers} from '../dist/world.js'
import {policy} from './route.js'
const fish=sites.find(a=>a.type=='fish')
const home=camps[0]
const vault=sites.find(a=>a.type=='vault'&&a.x< -2700&&a.y>1500)
const bell=sites.find(a=>a.type=='bell'&&a.region==4)
export function itinerary(extra=true){
 const play=policy()
 return function step(state){
 const {world:s,trial:e,menu,actions}=state
 const enabled=k=>actions.some(a=>a[0]==k)
 const go=objective=>play({...state,objective})
 const region=(extra?[1,2,0,3]:[2,0,1,3]).find(i=>s.stage[i]<4)
 if(menu=='journal')return enabled('goal'+region)?'goal'+region:'back'
 if(!extra){
 if(!e&&!menu&&s.goal!=region&&!s.depth&&region!=null)return 'Tab'
 return play(state)
 }
 if(menu=='fish')return s.caught.reduce((a,b)=>a+b)<4?'cast':'back'
 if(menu=='pip'){
 for(let i of [0,2,1])if(!s.trained[i]&&enabled('train'+i))return 'train'+i
 return 'back'
 }
 if(menu=='camp'){
 if(!s.trained.every(Boolean)&&s.fish.some(Boolean))return 'pip'
 if(enabled('forge'))return 'forge'
 if(enabled('cook')&&s.food<30)return 'cook'
 if(enabled('brew'))return 'brew'
 return 'back'
 }
 if(menu?.startsWith('echo'))return 'rematch'
 if(menu?.startsWith('folk'))return 'back'
 if(menu)return play(state)
 if(!s.trained.every(Boolean)){
 if(s.caught.reduce((a,b)=>a+b)<4)return go(fish)
 return go(home)
 }
 if(s.ending){
 if(s.rank===0)return go(bell)
 if(!(vault.id in s.taken))return go(vault)
 let visitor=villagers.find((v,i)=>!s.discover[i])
 if(visitor)return go(visitor)
 return 'finished'
 }
 if(!e){
 if(!s.depth&&s.goal!=region&&region!=null)return 'Tab'
 if(s.depth&&s.locks[s.depth]===7&&!s.relics[s.depth-1])return go(sites.find(a=>a.type=='relic'&&a.region==s.depth))
 if(!s.depth&&s.stage[region]===3&&!s.known.includes(region+1))return go(camps[region+1])
 }
 return play(state)
 }
}
