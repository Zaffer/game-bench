import {appendFileSync} from 'node:fs'
for(let p of process.argv.slice(2)){
 let r=Bun.spawn(['bun','tests/expedition.js','soak-'+p,p],{stdout:'inherit',stderr:'inherit'})
 const exit=await r.exited
 appendFileSync('.playtest/soak.log',new Date().toISOString()+' test exit '+p+' '+exit+'\n')
}
