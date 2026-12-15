import {cpSync,copyFileSync,readdirSync,writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
await Bun.build({entrypoints:["src/main.js"],target:"browser",throw:true})
cpSync('src','dist',{recursive:true})
for(const [face,weight] of [['cinzel',700],['jersey-10',400]]){
 const dir='node_modules/@fontsource/'+face
 copyFileSync(dir+'/files/'+face+'-latin-'+weight+'-normal.woff2','dist/'+face+'.woff2')
 copyFileSync(dir+'/LICENSE','dist/'+face+'-license.txt')
}
const files=readdirSync('dist').filter(f=>f!='sw.js'&&!f.endsWith('.jpg')).sort()
const hash=createHash('sha256')
for(const file of files)hash.update(file).update(readFileSync('dist/'+file))
const rev=hash.update(readFileSync('sw.template')).digest('hex').slice(0,12)
writeFileSync('dist/sw.js',readFileSync('sw.template','utf8').replace('VERSION',rev).replace('FILES',JSON.stringify(files)))
