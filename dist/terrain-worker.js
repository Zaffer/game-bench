import {paint} from './tiles.js'
self.onmessage=({data:[i,j]})=>{
 const bitmap=paint(i,j).transferToImageBitmap()
 self.postMessage({id:i*200+j,bitmap},[bitmap])
}
