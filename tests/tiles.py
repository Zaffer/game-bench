from browser import *
p=connect(debug=True)
result=p.evaluate("""async()=>{
 const {chunk,size}=await import('./raster.js')
 const {terrain}=await import('./terrain.js')
 const c=document.createElement('canvas')
 c.width=c.height=size
 const g=c.getContext('2d',{willReadFrequently:true})
 const samples=[]
 function render(i,j,tide){
   terrain(g,i*size,j*size,size,size,0,tide)
   return g.getImageData(0,0,size,size)
 }
 const equal=(u,v)=>u.data.every((n,i)=>n===v.data[i])
 const worker=new Worker('./tiles.js',{type:'module'})
 try{
   for(let i of [-5,0,6])for(let j of [-14,-9,-6,-3,-1,0,1])for(let tide of [0,1,2]){
     const data=await new Promise((resolve,reject)=>{
       worker.onmessage=e=>resolve(e.data)
       worker.onerror=e=>reject(Error(e.message))
       worker.postMessage({i,j,tide,key:0})
     })
     if(!data)throw Error('Worker unavailable')
     g.drawImage(data.canvas,0,0)
     const pixels=g.getImageData(0,0,size,size)
     data.canvas.close()
     const ref=chunk(i,j,tide)
     if(data.water.length!==ref.water.length||!data.water.every((n,k)=>n===ref.water[k]))throw Error('Wave data mismatch')
     if(!equal(pixels,ref.canvas.getContext('2d').getImageData(0,0,size,size)))throw Error('Pixels changed')
     const r=render(i,j,tide)
     if(tide&&j>=1||tide&&j<-7){
       if(!equal(r,render(i,j,0)))throw Error('Unsafe cache key')
       if(!equal(pixels,chunk(i,j,0).canvas.getContext('2d').getImageData(0,0,size,size)))throw Error('Unsafe tide alias')
     }
     samples.push([i,j,tide])
   }
   return samples.length
 }finally{worker.terminate()}
}""")
print('Matching tiles',result,flush=True)
p.close()
p=browser.new_page(service_workers='block')
p.on('pageerror',lambda e:errors.append(str(e)))
p.add_init_script("window.Worker=undefined")
p.goto(BASE)
p.wait_for_selector('#mainMenu button')
p.keyboard.press('Enter')
p.keyboard.down('a')
p.wait_for_function("window['brinewake:status']().players[0].x<-50",timeout=4000)
print('Main thread fallback playable')
browser.close();pw.stop();assert not errors,errors
