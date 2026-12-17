// Bake the three largest static scenery layers before the tide recedes.
import {paintGlade} from './plum.js'
import {yard} from './steam.js'
const art=[...paintGlade(),yard()].map(c=>c.transferToImageBitmap())
self.postMessage(art,art)
self.close()
