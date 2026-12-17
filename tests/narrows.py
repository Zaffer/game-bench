"""The worker should change when scenery is painted, never how it looks."""
from browser import *
p=connect(debug=True)
p.evaluate("""async()=>{
 const {paintGlade}=await import('./plum.js')
 const {yard}=await import('./steam.js')
 const worker=new Worker('./narrows.js',{type:'module'})
 const images=await new Promise((resolve,reject)=>{
   worker.onmessage=e=>resolve(e.data)
   worker.onerror=e=>reject(Error(e.message))
   setTimeout(()=>reject(Error('No art returned')),4500)
 })
 for(const [i,layer] of [...paintGlade(),yard()].entries()){
   const w=layer.width,h=layer.height
   const c=document.createElement('canvas')
   c.width=w;c.height=h
   const g=c.getContext('2d',{willReadFrequently:true})
   g.drawImage(images[i],0,0)
   const actual=g.getImageData(0,0,w,h).data
   const expected=layer.getContext('2d').getImageData(0,0,w,h).data
   const diff=actual.reduce((sum,n,j)=>sum+(n!==expected[j]),0)
   if(diff)throw Error(i+' changed '+diff+' channels')
   images[i].close()
 }
}""")
print('Three Narrows layers identical on and off the main thread')
browser.close();pw.stop()
assert not errors,errors
