// These entries are also readable after the events in the keeper's log.
const crossing=[
 ['The last ferry','Your sister Lio has the last families aboard. The fog has swallowed the light.','Ring both shore bells to call the tide out. Lio knows the sound.'],
 ['The broken chain','Edda drowned holding the ferry chain through the last flood. She’s still holding it.','Break her grip before the rising chain tears the hull open.'],
 ['First light','The chain falls slack. Lio brings every passenger home. She won’t let go of your coat.','“I heard you all the way out there.”']
]
export function illustration(index){
 return '<div class="storyArt s'+index+'" role="img" aria-label="'+crossing[index][0]+'"></div>'
}
export function story(index){
 const [,first,second]=crossing[index]
 return illustration(index)+'<p>'+first+'</p><p><em>'+second+'</em></p>'
}
export function intro(){
 return '<div class="prologueArt storyArt s0"></div><div><strong>Last ferry out of the flood</strong><span>Your sister Lio has the last families aboard.<br>Ring both shore bells to guide her through the fog.</span></div>'
}
export function entries(p){
 const log=['The last ferry']
 if(p.west)log.push('Ember Watch')
 if(p.east)log.push('Chime Abbey')
 if(p.tide===2||p.memorial)log.push('The broken chain')
 if(p.tow===3)log.push('A line to shore')
 if(p.won)log.push('First light')
 if(p.lantern)log.push('A light for Edda')
 return log
}
export function page(p,key){
 switch(key){
 case 'The last ferry':return story(0)+'<p class="tip">The west road runs through Foxwood. Take the east road through the wrecks to Chime Abbey.</p>'
 case 'The broken chain':return story(1)+'<p class="tip">North of the village, beyond the Breakwater. Dash through the surf or take the gap marked in gold. Strike a glowing chain pin, or face Edda. Let your blade rest half a second, then strike as she flashes gold.</p>'
 case 'A light for Edda':return '<p>We lit one lantern for Edda. By the time it cleared the mast, every window in Gullhaven had opened. I lost count of the others.</p><p><em>Low, high, middle, high.</em> Lio still hums it when the wind gets up.</p>'
 case 'A line to shore':return '<p>Three turns on the drum. Each time the swell came up, the hands on deck pulled with me. When the strain came off the chain, Lio looped the spare rope round her waist.</p><p><em>“My turn to pull.”</em></p>'
 case 'First light':return story(2)+'<p class="tip">The ferry lies just beyond the village pier. The deepest echo you’ve beaten is '+p.depth+'.</p>'
 case 'Ember Watch':return '<p>The old watch bell shook the leaves from the trees. A horn answered once from the fog, then twice. Lio’s signal.</p><p><em>Hot glass</em> · The lantern burns brighter. Every flare deals 10 more damage.</p>'
 case 'Chime Abbey':return '<p>Low, high, middle, high. The glass answered with the notes we used to whistle to each other on the walk home.</p><p><em>Salt wind</em> · Your cloak lifts you off the ground. Dash recharges in just over half a second.</p>'
 }
}
