// Actions are stable identifiers. Keyboard movement follows physical codes,
// so changing the desktop layout does not rotate the movement cluster.
export const defaults={
 keyboard:{up:'KeyW',left:'KeyA',down:'KeyS',right:'KeyD',hit:'KeyJ',flare:'KeyK',dash:'Space',heal:'KeyQ',use:'KeyE',map:'KeyM',pack:'KeyI'},
 second:{up:'ArrowUp',left:'ArrowLeft',down:'ArrowDown',right:'ArrowRight',hit:'Slash',flare:'Period',dash:'Comma',heal:'ShiftRight',use:'Enter',map:'KeyP',pack:'KeyO'},
 pad:{use:0,dash:1,hit:2,flare:3,heal:4,dash2:5,flare2:6,hit2:7}
}
export const bindingNames={up:'Move up',left:'Move left',down:'Move down',right:'Move right',hit:'Strike',flare:'Flare',dash:'Dash',heal:'Drink flask',use:'Interact',map:'Sea chart',pack:'Pack',hit2:'Strike 2',dash2:'Dash 2',flare2:'Flare 2'}
const labels={Space:'Space',ShiftRight:'R Shift',ShiftLeft:'L Shift',ArrowUp:'↑',ArrowDown:'↓',ArrowRight:'→',ArrowLeft:'←',Slash:'/',Backslash:'\\',Period:'.',Comma:',',Minus:'−',Equal:'=',Quote:'’',Semicolon:';',BracketLeft:'[',BracketRight:']',Backquote:'`',Enter:'Enter',NumpadEnter:'Num Enter'}
const buttons=['A','B','X','Y','LB','RB','LT','RT',null,null,'LS','RS']
const allowed=code=>typeof code==='string'&&code!=='KeyF'&&(Object.hasOwn(labels,code)||/^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code))
export function pretty(code){
 if(typeof code==='number')return buttons[code]
 return labels[code]||code.replace(/^(Digit|Key)/,'').replace('Numpad','Num ')
}
export function fromSave(data){
 const result=structuredClone(defaults),taken=new Set()
 for(const device of Object.keys(defaults)){
   for(const action of Object.keys(defaults[device])){
     const key=data?.[device]?.[action]
     if(device==='pad'?!(Number.isInteger(key)&&buttons[key]):!allowed(key))return structuredClone(defaults)
     if(taken.has(key))return structuredClone(defaults)
     if(key==='Enter'&&device!=='second')return structuredClone(defaults)
     taken.add(key);result[device][action]=key
   }
 }
 return result
}
export function assign(map,device,action,code){
 const pad=device==='pad'
 if(!pad&&code==='KeyF')return 'F is reserved for fullscreen. Choose another key.'
 if(pad?!(Number.isInteger(code)&&buttons[code]):!allowed(code))return pad?'Use a face button, shoulder button, trigger or stick click.':'Use a letter, digit, arrow, shift, space or punctuation key.'
 const other=device==='keyboard'?'second':'keyboard'
 if(!pad&&(Object.values(map[other]).includes(code)||code==='Enter'&&device!=='second'))return 'That key belongs to the other player.'
 const previous=map[device][action]
 for(const [key,value] of Object.entries(map[device]))if(value===code)map[device][key]=previous
 map[device][action]=code
 return null
}
export function configured(profile){
 const result=new Map()
 for(const seat of ['keyboard','second'])for(const [k,v] of Object.entries(profile[seat])){
   result.set(v,[seat,k])
 }
 for(const [key,action] of Object.entries({ShiftLeft:'dash',Tab:'pack'})){
   if(!result.has(key))result.set(key,['keyboard',action])
 }
 for(const [i,action] of ['use','hit','flare','dash','heal','pack','map'].entries()){
   if(!result.has('Numpad'+i))result.set('Numpad'+i,['second',action])
 }
 return result
}
export const binds={
 keyboard:{move:'WASD',aim:'Mouse',hit:'J',dash:'Space',flare:'K',use:'E',heal:'Q',map:'M',pack:'I',menu:'Esc'},
 second:{move:'Arrows',aim:'Auto',hit:'/',dash:',',flare:'.',use:'Enter',heal:'R Shift',map:'P',pack:'O'},
 pad:{move:'L stick',aim:'R stick',hit:'X / RT',dash:'B',flare:'Y / LT',use:'A',heal:'LB',map:'View',pack:'D-pad ↑',menu:'Start'},
 touch:{move:'Left thumb',aim:'Auto',hit:'Sword',dash:'Chevrons',flare:'Star',use:'Diamond',heal:'Flask',map:'Map',pack:'Pack',menu:'Menu'}
}
export function describe(profile){
 for(const device of Object.keys(profile)){
   const layout=profile[device]
   for(const k of ['hit','flare','use','heal','dash','map','pack']){
     if(layout[k]==null)continue
     const alt=layout[k+'2']
     binds[device][k]=pretty(layout[k])+(alt!=null&&k!=='dash'?' / '+pretty(alt):'')
   }
   if(device==='pad')continue
   const move=['up','left','down','right'].map(k=>pretty(layout[k])).join('')
   binds[device].move=move==='↑←↓→'?'Arrows':move
 }
}
