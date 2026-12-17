// These entries are also readable after the events in the keeper's log.
const crossing=[
 ['The last ferry','Two short whistles meant one of us was lost. We made Edda promise to come, however thick the fog. Tonight it’s my sister Lio whistling from the last ferry.','Ring both shore bells to call the tide out. Lio knows the sound.'],
 ['The broken chain','Edda taught us that signal. She drowned here years ago, hauling a ferry to safety. She’s still holding the chain.','The rising links will split Lio’s hull. Free Edda from the chain.'],
 ['First light','Lio counts the last family off the ferry, then runs to you. She hugs you so hard the whistle leaves a mark.','“I was whistling for you. She came too.”']
]
export function illustration(index){
 return '<canvas class="storyArt" width="244" height="80" data-story="'+index+'" aria-label="'+crossing[index][0]+'"></canvas>'
}
export function story(index){
 const [,first,second]=crossing[index]
 return illustration(index)+'<p>'+first+'</p><p><em>'+second+'</em></p>'
}
export function intro(){
 return illustration(0)+'<div><strong>Two short whistles</strong><span>My sister Lio whistles twice from the last ferry. She’s lost in the fog. Edda taught us that signal.</span></div>'
}
export function entries(p){
 const log=['The last ferry']
 if(p.sighting)log.push('The empty coat')
 if(p.west)log.push('Ember Watch')
 if(p.east)log.push('Chime Abbey')
 if(p.tide===2||p.memorial)log.push('The broken chain')
 if(p.tow===3)log.push('A line to shore')
 if(p.steel===7)log.push('Tide steel')
 if(p.lesson)log.push('Plum circle')
 if(p.won)log.push('First light')
 if(p.lantern)log.push('A light for Edda')
 return log
}
export function page(p,key){
 switch(key){
 case 'The last ferry':return story(0)+'<p class="tip">The west road runs through Foxwood. Take the east road through the wrecks to Chime Abbey.</p>'
 case 'The empty coat':return '<p>We buried Edda’s coat with a stone in each pocket. There was nothing else to put in the ground.</p><p>Tonight I saw her rowing. That same crooked salute. That same coat.</p><p><em>'+(p.sighting===2?'I lifted my light to hers. The glass is still warm.':'I let her drift past. I couldn’t find my voice.')+'</em></p>'
 case 'The broken chain':return story(1)+'<p class="tip">North of the village, beyond the Breakwater. Dash through the surf or take the gap marked in gold. Strike a glowing chain pin, or face Edda. Rest the blade, then strike on gold. When Lio whistles, stand in the light.</p>'
 case 'A light for Edda':return '<p>We lit one lantern for Edda. By the time it cleared the mast, every window in Gullhaven had opened. I lost count of the others.</p><p><em>Low, high, middle, high.</em> Lio still hums it when the wind gets up.</p>'
 case 'Tide steel':return '<p>Found Mara’s mark on the hammer at West Narrows. An anchor, the same as on every link that held Edda at the Court. She used to say the trick was knowing when to let go.</p><p><em>Tide steel</em> · After two swings, wait for the blue glint. Strike to send out a crescent. It now follows you home. Step aside to bend the path through foes or their bolts.</p>'
 case 'Plum circle':return '<p>“Feet first. Sword second.” I can hear Edda just as clearly as the day Lio hit her thumb. We laughed until the blossoms fell.</p><p>'+(p.lesson===2?'This time I even beat the captain. She held out her hand. I reached for it, and came away with a petal.':'At the third touch, her shadow bowed.')+'</p><p><em>The captain’s lesson</em> · Wider circles of light when Lio calls at the Court.</p>'
 case 'A line to shore':return '<p>Three turns on the drum. Each time the swell came up, the hands on deck pulled with me. When the strain came off the chain, Lio looped the spare rope round her waist.</p><p><em>“My turn to pull.”</em></p>'
 case 'First light':return story(2)+'<p class="tip">The ferry lies just beyond the village pier. The deepest echo you’ve beaten is '+p.depth+'.</p>'
 case 'Ember Watch':return '<p>The old watch bell shook the leaves from the trees. A horn answered once from the fog, then twice. Lio’s signal.</p><p><em>Hot glass</em> · The lantern burns brighter. Every flare deals 10 more damage.</p>'
 case 'Chime Abbey':return '<p>Low, high, middle, high. The glass answered with the notes we used to whistle to each other on the walk home.</p><p><em>Salt wind</em> · Your cloak lifts you off the ground. Dash recharges in just over half a second.</p>'
 }
}
