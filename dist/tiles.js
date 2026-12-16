import {chunk} from './raster.js'
self.onmessage=({data:{i,j,key,tide}})=>{
 try{
  const tile=chunk(i,j,tide)
  const canvas=tile.canvas.transferToImageBitmap()
  const water=Uint16Array.from(tile.water)
  self.postMessage({key,canvas,water},[canvas,water.buffer])
 }catch{
  self.postMessage(null)
 }
}
