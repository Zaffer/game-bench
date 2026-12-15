// Fixed checks against the output tree. A failed probe earns no partial credit.
// Seven points require independent playtesters and cannot be awarded by this tool.
import {existsSync,readFileSync,writeFileSync,readdirSync,statSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
mkdirSync('.playtest',{recursive:true})
const read=f=>readFileSync(f,'utf8')
let results=[],errors=[],probes={}
async function probe(s){
 const job=Bun.spawn([s.endsWith('.py')?'python3':'bun',...s.split(' ')],{stdout:'pipe',stderr:'pipe'})
 let [output,error,code]=await Promise.all([new Response(job.stdout).text(),new Response(job.stderr).text(),job.exited])
 probes[s]={output,error,code}
 if(code){console.error(s,error.slice(-1100));errors.push(s)}
 console.log(code?'FAIL':'PASS',s)
 return !code
}
function award(category,test,value,ok,feedback){
 results.push({category,test,value,score:ok?value:0,feedback:ok?'':feedback})
}
const feel='Feel and tactics',world='World and presentation',growth='Chapter and growth',party='Cooperation',devices='Devices',safety='Reliability'
const qa=await probe('tests/quality.js')
const scope=await probe('tests/scope.js')
const tactic=await probe('tests/tactics.js')
const vaults=await probe('tests/vaults.js')
const companion=await probe('tests/companion.js')
const story=await probe('tests/journey.js 1')
const routes=await probe('tests/rehearse.js')
const both=await probe('tests/sim.js')
const audit=await probe('tests/audit.js')
const a=audit?JSON.parse(read('.playtest/audit.json')):{}
const local=await probe('tests/browser.js')
const rtc=await probe('tests/peers.js')
const delayed=await probe('tests/latency.js')
const controls=await probe('tests/devices.js')
const panels=await probe('tests/panels.js')
const hud=await probe('tests/legibility.js')
const after=await probe('tests/after.js')
const gallery=await probe('tests/gallery.js')
const staticCheck=await probe('tests/scenes.py')
const files=readdirSync('dist')
const size=files.reduce((n,f)=>n+statSync('dist/'+f).size,0)
const tags=JSON.parse(read('dist/game.json'))
const promo=[1,2,3].every(i=>existsSync('dist/screen'+i+'.jpg'))
const long=existsSync('.playtest/soak.log')?read('.playtest/soak.log'):''
const real=existsSync('.playtest/journey-save.json')?JSON.parse(read('.playtest/journey-save.json')).world.ending:false
award(feel,'Movement within one frame on 19 of 20 probes',5,audit&&a.input.filter(([f])=>f===1).length>=19,'Poll held input before simulation.')
award(feel,'95th percentile movement frames under 24 ms',4,audit&&a.motion.p95<24,'Inspect chunk generation and drawing cost.')
award(feel,'Chargers, shooters and melee have telegraphs',4,qa,'Add readable windup and attack variety.')
award(feel,'Perfect roll, reflection and all pulse variants',5,tactic,'Exercise defensive counters under pressure.')
award(feel,'Human review of impact and comfort',2,false,'Needs a human player and physical controls.')
award(world,'Access to sites, room links, distinct locations',5,qa&&story,'Check islands, collisions and navigation.')
award(world,'Distinct guardian and chamber captures',5,gallery&&staticCheck,'Check region assets and camera framing.')
award(world,'Sound output during combat',3,audit&&a.sounds>10,'Verify AudioContext resumes after activation.')
award(world,'Promotional images from play at requested size',4,staticCheck&&promo,'Export three distinct gameplay photos.')
award(world,'Independent art and audio critique',3,false,'Needs independent listeners and viewers.')
award(growth,'All 16 encounters and 12 locks on foot',6,story&&routes&&probes['tests/journey.js 1'].output.includes('4444 travel'),'Check the blocked route or encounter.')
award(growth,'Ending recorded by real-time browser expedition',3,real||long.includes('Main story complete'),'Run tests/expedition.js to the ending.')
award(growth,'Two choices, echoes and recovery',4,both&&tactic&&after&&vaults,'Verify both endings and a stronger rematch.')
award(growth,'Companion behaviors and fishing',4,companion&&controls,'Test each learned trick, timing and supplies.')
award(growth,'Gear, gifts and travel',3,controls,'Exercise camp options and travel.')
award(party,'Shared-screen movement and two pads',5,local&&controls,'Check pairing, separate motion and pause.')
award(party,'Four peers and predicted guest actions',5,rtc&&delayed,'Test host and two isolated client contexts.')
award(party,'Revive, disconnect and retained host progress',3,rtc&&tactic,'Test recovery and save ownership.')
award(party,'Remote networks across NAT configurations',2,false,'Needs devices on separate networks.')
award(devices,'Portrait and landscape multitouch',4,controls&&hud,'Exercise both fingers on small screens.')
award(devices,'Ultrawide and television dimensions',2,controls&&panels,'Check display variants.')
award(devices,'Twin sticks, controls and menu navigation',4,controls&&local,'Run controller and browser regression tests.')
award(safety,'Storage size and namespace',3,audit&&a.offline.bytes<500000&&[...a.offline.keys,...a.offline.store].every(k=>k.startsWith(tags.id+':')),'Inspect keys and byte counts.')
award(safety,'Chrome installation, offline restart and exit',4,scope&&audit&&a.exit&&a.resume&&!a.installable.length,'Check the origin, scope and manifest.')
award(safety,'Size, source parity and deployment contract',4,qa&&size<20000000&&tags.id=='emberwake-vale'&&tags.tagline&&files.includes('AGENTS.md')&&promo,'Ensure dist contains all delivery files.')
award(safety,'No errors during automated probes',4,!errors.length&&!a.errors?.length,'Review the failing probe logs.')
const score=results.reduce((v,a)=>v+a.score,0)
const digest=createHash('sha256')
for(let f of files.sort())digest.update(f).update(readFileSync('dist/'+f))
const report={tree:digest.digest('hex'),score,size,results,errors,metrics:a,probes}
writeFileSync('.playtest/judge.json',JSON.stringify(report,null,2))
console.log('Automated score',score,'/ 100')
for(let a of results.filter(r=>!r.score))console.log(a.test,'—',a.feedback)
if(errors.length||score<90)process.exitCode=1
