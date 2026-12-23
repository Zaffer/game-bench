import { sound, volume, unlock } from './audio.js'
import { flight, tick, clamp } from './flight.js'
import { size, world, draw, controls, canvas } from './draw.js'
import { routes, crew, weapons, upgrades, radio, gifts } from './story.js'
import { connect } from './online.js'
const key = 'wakefall:pilot'
let save = {
  scores: [],
  medals: [],
  level: 0,
  credits: 90,
  mods: [0, 0, 0, 0, 0],
  weapon: 0,
  job: null,
  played: false,
  stage: 1,
  visits: [],
  ending: '',
  best: 0,
  music: true,
  mute: false,
  quality: 2,
  shake: true,
  assist: false,
  difficulty: 1,
}
try {
  Object.assign(save, JSON.parse(localStorage.getItem(key)))
} catch {}
const store = () => {
  try {
    localStorage.setItem(key, JSON.stringify(save))
  } catch {
    toast('Storage unavailable')
  }
}
let game = null,
  page = 'home',
  backPage = 'home',
  settingsBack = 'home',
  index = 0,
  device = navigator.maxTouchPoints ? 'touch' : 'mouse'
let party = 1,
  duel = false,
  result,
  selectedCrew = 0,
  net = null,
  guest = false,
  flightLevel = 0
let keys = {},
  mouse = { active: false, x: 0, y: 0, index: 0 },
  sticks = {},
  events = {},
  lastPad = [],
  assigned = []
let ui = document.querySelector('main'),
  back = document.querySelector('#back'),
  notice = document.querySelector('#notice'),
  noticeId
const shapes = {
  play: 'M4 15 12 2l8 13-8-3z M8 18l4-2 4 2 M12 19v3',
  multi:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4a3.5 3.5 0 0 1 0 7 M17 14q5 0 5 6',
  hangar: 'M2 21V8L12 3l10 5v13h-4V11H6v10z M6 15h12 M6 19h12',
  gear: 'M10 2h4l.7 2.6 2 .9 2.5-1.1 2.1 3.5-2 2v4l2 2-2.1 3.5-2.5-1.1-2 .9L14 22h-4l-.7-2.8-2-.9-2.5 1.1-2.1-3.5 2-2v-4l-2-2 2.1-3.5 2.5 1.1 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  exit: 'M10 4H4v16h6 M9 12h12m-5-5 5 5-5 5',
  arrow: 'M5 5l7 7-7 7 M12 5l7 7-7 7',
  back: 'M20 12H4m7 7-7-7 7-7',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  audio: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m-6 0 6-6',
  cash: 'M12 2l9 6v9l-9 5-9-5V8z M3 8l9 5 9-5 M12 13v9 M8 5l9 6',
  tool: 'M21 5l-5 5-3-3 5-5a6 6 0 0 0-8 7L3 16a3 3 0 0 0 5 5l7-7a6 6 0 0 0 6-9z',
  aim: 'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M12 1v7m0 8v7M1 12h7m8 0h7',
  power: 'M14 2 4 14h7l-1 8 10-12h-7z',
  pad: 'M6 6h12q3 0 4 11 0 4-5-1H7q-5 5-5 1Q3 6 6 6z M6 11h4m-2-2v4m8-3h.1m2 2h.1',
  check: 'M4 12l5 5L20 6',
}
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  shapes[k] +
  '"/></svg>'
const btn = (id, name, ic = '', style = '', suffix = '') =>
  '<button class="' +
  style +
  '" data-action="' +
  id +
  '">' +
  (ic ? icon(ic) : '') +
  '<span>' +
  name +
  '</span>' +
  (suffix ? '<small>' + suffix + '</small>' : style === 'hot' ? icon('arrow') : '') +
  '</button>'
const tag = (name, title) =>
  '<div class="tag"><i class="stripes"></i>' + name + '</div><h1>' + title + '</h1>'
const funds = () => '<div class="credits">' + icon('cash') + save.credits + ' salvage</div>'
const nav = (content, back = 'back', caption = 'Back') =>
  '<nav>' + content + (back ? btn(back, caption, 'back', 'flat') : '') + '</nav>'
const face = (i, words) =>
  '<div class="row"><div class="portrait" style="background-position-x:' +
  i * 50 +
  '%"></div><div><label>' +
  crew[i][0] +
  ' &nbsp; / &nbsp; ' +
  crew[i][1] +
  '</label><p>' +
  words +
  '</p></div></div>'
const toggle = (id, text, enabled) => btn(id, text, '', '', '‹ ' + enabled + ' ›')
const onlineCount = () => (net ? net.ids.length + 1 : party)
const build = () => ({ mods: [...save.mods], weapon: save.weapon })
function toast(text) {
  notice.textContent = text
  clearTimeout(noticeId)
  noticeId = setTimeout(() => (notice.textContent = ''), 2400)
}
function buttons() {
  return [...ui.querySelectorAll('button')]
}
function focus(n, visible = true) {
  let list = buttons()
  if (!list.length) return
  index = (n + list.length) % list.length
  for (let b of list) b.classList.remove('focus')
  if (visible) {
    list[index].classList.add('focus')
    list[index].scrollIntoView({ block: 'nearest' })
  }
}
function screen(name, keep = false) {
  page = name
  document.body.classList.toggle('flying', name === 'flight')
  volume(save, name === 'flight')
  if (name === 'flight') {
    ui.className = ''
    ui.innerHTML = ''
    return
  }
  let body = '',
    style = '',
    pop = !!game && ['pause', 'settings', 'help', 'wait', 'gift'].includes(name)
  ui.className = pop ? 'overlay' : name === 'home' || name === 'hangar' ? '' : 'panel'
  if (!pop) back.className = name === 'home' ? 'title' : 'base'
  let m = routes[save.level],
    next = m ? 'Sortie ' + String(save.level + 1).padStart(2, '0') + '  /  ' + m[0] : 'Endless patrol'
  const start = btn('campaign', save.played ? 'Continue' : 'Start campaign', 'play', 'hot')
  const gear = btn('settings', 'Settings', 'gear'),
    hangar = btn('hangar', 'Hangar', 'hangar')
  const tools =
    '<div class="tools"><button data-action="mute" aria-label="Toggle sound">' +
    icon(save.mute ? 'mute' : 'audio') +
    '</button><button data-action="full" aria-label="Fullscreen">' +
    icon('full') +
    '</button></div>'
  const go = btn('campaign', next, 'play', 'hot')
  const story = routes[flightLevel]
  switch (name) {
    case 'home':
      style = 'home'
      body =
        '<img class="logo" src="./art/title.svg" alt="Wakefall"><div class="chapter"><b>Chapter 01</b><i></i>The Last Relay</div>' +
        nav(
          start + btn('multi', 'Multiplayer', 'multi') + hangar + gear + btn('exit', 'Exit', 'exit'),
          '',
        ) +
        '<div class="foot">' +
        (device === 'pad'
          ? '<kbd>↑ ↓</kbd> Navigate &nbsp; <kbd>A</kbd> Select'
          : '<kbd>↑</kbd><kbd>↓</kbd><span>Navigate</span><kbd>Enter</kbd><span>Select</span>') +
        '</div>' +
        tools
      break
    case 'hangar':
      body =
        tag('Carrier  /  Albatross', 'Hangar') +
        funds() +
        nav(
          go +
            btn('shop', 'Engineering', 'tool', '', save.job ? 'Building' : '') +
            btn('weapon', 'Armory', 'aim') +
            btn('crew', 'Crew quarters', 'multi') +
            btn('grid', 'Relay lab', 'power', '', 'LV ' + save.stage) +
            (save.level
              ? btn(
                  'records',
                  'Flight log',
                  'check',
                  '',
                  save.medals.filter(Boolean).length + ' / ' + routes.length + ' ★',
                )
              : '') +
            (net ? btn('leave', 'Disband wing', 'exit') : btn('multi', 'Multiplayer', 'multi')),
          'home',
          'Main menu',
        )
      break
    case 'records':
      style = 'wide'
      body =
        tag('Mission archive', 'Flight log') +
        '<p>Replay a cleared sortie for salvage. Earn an ace star by completing it on Ace challenge.</p>' +
        nav(
          routes
            .slice(0, save.level)
            .map(([n], i) =>
              btn(
                'log' + i,
                '0' + (i + 1) + ' &nbsp; ' + n,
                save.medals[i] ? 'check' : 'play',
                '',
                (save.medals[i] ? '★ ' : '') + (save.scores[i] || 0),
              ),
            )
            .join('') + (save.ending ? btn('ending', 'Final transmission', 'multi') : ''),
        )
      break
    case 'brief':
      body = tag(
        duel
          ? 'Combat simulation'
          : story
            ? 'Sortie 0' + (flightLevel + 1) + '   /   Chapter 01'
            : 'Free flight',
        duel ? 'Duel' : story?.[0] || 'Endless patrol',
      )
      if (!duel && story)
        body +=
          face(story[4] === 'Ivo' ? 1 : 0, story[2]) +
          '<p><b>Objective &nbsp; / &nbsp;</b>' +
          story[1] +
          '</p>'
      else
        body +=
          '<p>' +
          (duel
            ? 'Last pilot alive wins. Dash through enemy shots and use your pulse to reflect them.'
            : 'Survive successive patrols. A flagship appears every fourth wave. Best score &nbsp; ' +
              save.best) +
          '</p>'
      body +=
        '<p>' +
        onlineCount() +
        ' pilot' +
        (onlineCount() > 1 ? 's' : '') +
        ' &nbsp; / &nbsp; ' +
        weapons[save.weapon][0] +
        '</p>'
      if (!flightLevel || duel) body += '<p>' + hints() + '</p>'
      if (challenge)
        body +=
          '<p><b>Ace challenge</b> &nbsp; No shields or repairs. Your guns deal double damage. Survive for double salvage and an ace star.</p>'
      body += nav(
        btn('launch', 'Launch', 'play', 'hot') +
          (backPage === 'records' ? toggle('ace', 'Ace challenge', challenge ? 'On' : 'Off') : '') +
          btn('help', 'Flight controls', 'pad'),
      )
      break
    case 'gift': {
      let [who, line] = radio[Math.min(flightLevel, 9)]
      body =
        tag('Field refit  /  Wave ' + game.wave, 'Power surge') +
        face(who, line) +
        '<p>Route spare power for the rest of this flight.' +
        (guest ? ' Waiting for the host.' : '') +
        '</p>'
      if (!guest)
        body += nav(
          gifts
            .map(([n, d, k], i) =>
              i === 1 && game.ace
                ? ''
                : '<div>' +
                  btn('gift' + i, n, k, i === 0 ? 'hot' : '') +
                  '<p class="perk">' +
                  d +
                  '</p></div>',
            )
            .join(''),
          '',
        )
      else body += nav(btn('leave', 'Disconnect', 'exit'), '')
      break
    }
    case 'pause':
      body =
        tag('Flight suspended', duel ? 'Duel' : story?.[0] || 'Patrol') +
        nav(
          btn('resume', 'Resume', 'play', 'hot') +
            btn('help', 'Flight controls', 'pad') +
            gear +
            (guest ? btn('leave', 'Disconnect', 'exit') : btn('abort', 'Abandon flight', 'exit')),
          '',
        )
      break
    case 'settings':
      body =
        tag('System', 'Settings') +
        nav(
          toggle('mute', 'Sound', save.mute ? 'Off' : 'On') +
            toggle('music', 'Music', save.music ? 'On' : 'Off') +
            toggle('quality', 'Graphics', ['Low', 'Medium', 'High'][save.quality]) +
            toggle('shake', 'Screen shake', save.shake ? 'On' : 'Off') +
            toggle('assist', 'Auto fire', save.assist ? 'On' : 'Off') +
            (!game
              ? toggle(
                  'difficulty',
                  'Difficulty',
                  save.difficulty === 1 ? 'Standard' : save.difficulty < 1 ? 'Story' : 'Veteran',
                )
              : '') +
            btn('help', 'Flight controls', 'pad') +
            btn('full', 'Fullscreen', 'full'),
        )
      break
    case 'help':
      body =
        tag('Pilot handbook', 'Flight controls') +
        '<p><b>Keyboard</b> &nbsp; WASD to move. Aim and fire with mouse or hold Space to track and fire. Shift dashes. E or right click sends a pulse. Esc pauses.</p><p><b>Controller</b> &nbsp; Left stick moves. Right stick aims and fires. RT tracks and fires. RB dashes. LB pulses. Start pauses.</p><p><b>Touch</b> &nbsp; Drag left to fly and right to shoot. Tap Dash or Pulse. Tap the top right to pause.</p><p>Dash through ships to ram them safely. Pulse stuns and reflects nearby bullets. Stay near downed pilots to revive them. Gold drops pay for upgrades. Green drops repair hull.</p>' +
        nav('')
      break
    case 'shop':
      style = 'wide'
      body =
        tag('Hangar', 'Engineering') +
        funds() +
        '<p>Install one upgrade at a time. Work continues in flight. Each rank takes 20 seconds to fabricate.</p>' +
        nav(
          upgrades
            .map(([n], i) =>
              btn(
                'mod' + i,
                n + '  ' + save.mods[i] + '/4',
                'tool',
                '',
                save.job?.i === i ? '<span id="timer"></span>' : save.mods[i] >= 4 ? 'Max' : cost(i) + ' ◆',
              ),
            )
            .join(''),
        ) +
        '<p id="desc"></p>'
      break
    case 'weapon':
      body =
        tag('Hangar', 'Armory') +
        '<p>Choose the main gun for your next sortie.</p>' +
        weapons
          .map(
            ([n, d], i) =>
              '<p>' +
              d +
              '</p>' +
              btn(
                'gun' + i,
                n,
                save.weapon === i ? 'check' : 'aim',
                save.weapon === i ? 'hot' : '',
                save.weapon === i ? 'Equipped' : '',
              ),
          )
          .join('') +
        nav('')
      break
    case 'crew':
      body =
        tag('Albatross', 'Crew quarters') +
        face(selectedCrew, crew[selectedCrew][2][Math.min(3, Math.floor(save.level / 3))]) +
        nav(
          crew
            .map(([n], i) =>
              btn('crew' + i, n, 'multi', '', !save.visits.includes(i + save.level * 3) ? '+15 ◆' : ''),
            )
            .join(''),
        )
      break
    case 'grid':
      makeGrid()
      style = 'wide'
      body =
        tag('Relay lab   /   Level ' + save.stage, 'Crosswire') +
        funds() +
        '<p>Rotate the tiles until the cyan signal reaches every terminal. All wires must connect. Earn ' +
        reward() +
        ' salvage.</p><div id="puzzle"></div>' +
        nav(btn('reset', 'Reset circuit', 'power'))
      break
    case 'result': {
      let win = result.end === 'won',
        patrol = !story
      body = tag(
        duel ? 'Simulation over' : win ? 'Sortie complete' : patrol ? 'Patrol over' : 'Signal lost',
        duel ? result.end : win ? story[0] : patrol ? 'Endless patrol' : 'Flight failed',
      )
      if (win) body += face(story[4] === 'Ivo' ? 1 : 0, story[5])
      else if (!duel)
        body +=
          '<p>' +
          (result.cargo?.hp <= 0
            ? 'The transport was destroyed. Stay in its ring to shield it.'
            : 'Your escape pod made it back. Salvage secured.') +
          '</p>'
      if (result.ace && win) body += '<div class="credits">★ Ace challenge cleared</div>'
      if (!duel)
        body +=
          '<p>' +
          result.kills +
          ' kills &nbsp; / &nbsp; ' +
          result.points +
          ' points &nbsp; / &nbsp; ×' +
          result.best +
          ' chain</p><div class="credits">' +
          icon('cash') +
          ' +' +
          result.cash +
          ' salvage</div>'
      body += nav(
        guest
          ? btn('wait', 'Wait for host', 'multi', 'hot') + btn('leave', 'Disconnect', 'exit')
          : win && flightLevel === routes.length - 1 && !save.ending
            ? btn('choice', 'The ledger', 'play', 'hot')
            : win
              ? btn('hangar', 'Return to hangar', 'hangar', 'hot') +
                (backPage === 'records'
                  ? btn('records', 'Flight log', 'check')
                  : btn('campaign', 'Next sortie', 'play'))
              : btn('launch', duel ? 'Rematch' : 'Retry', 'play', 'hot') + hangar,
        '',
      )
      break
    }
    case 'choice':
      body =
        tag('Final transmission', 'The ledger') +
        face(
          0,
          'It names every captain who signed a false manifest. Me included. Broadcast everything, or black out the signatures first? It’s your radio.',
        ) +
        nav(
          btn('truth', 'Send the full ledger', 'play', 'hot') + btn('protect', 'Protect the crew', 'multi'),
          '',
        )
      break
    case 'ending':
      back.className = 'homecoming'
      ui.className = 'ending'
      body =
        tag('Main story complete', 'The Last Relay') +
        face(
          0,
          save.ending === 'truth'
            ? 'They took my wings. My sister stuck them on her fridge. I’m teaching the inquiry how to read a load sheet.'
            : 'They still let me fly. But I’ll tell the families what I signed, one kitchen table at a time.',
        ) +
        face(
          2,
          'Thirty-nine passengers delivered. I have deleted the distress call. I kept the sound of them laughing.',
        ) +
        '<p>Endless patrol unlocked. Keep your ship, upgrades and crew for the fights ahead.</p>' +
        nav(
          btn('hangar', 'Return to hangar', 'hangar', 'hot') + btn('campaign', 'Endless patrol', 'play'),
          '',
        )
      break
    case 'multi':
      body =
        tag('Multiplayer', 'Form a wing') +
        '<p>Share a screen with a friend or fly online with up to four pilots. In co-op, stick close to revive a downed wingmate.</p>' +
        nav(
          btn('local', 'Couch co-op', 'multi', 'hot') +
            btn('duel', 'Local duel', 'aim') +
            btn('host', 'Host online', 'play') +
            btn('join', 'Join online', 'multi'),
        )
      break
    case 'local':
      body =
        tag('Two pilots', duel ? 'Local duel' : 'Couch co-op') +
        '<p>Use two controllers or share a keyboard. With one controller, it flies P2.</p><p><b>P1</b> &nbsp; WASD + mouse or Space. Shift to dash, E to pulse.</p><p><b>P2</b> &nbsp; Arrow keys to move. Hold / to track and fire, . to dash, , to pulse.</p>' +
        nav(btn('localplay', duel ? 'Begin duel' : 'Fly campaign', 'play', 'hot'))
      break
    case 'join':
      body =
        tag('Online wing', 'Join online') +
        '<p>Enter the six-character code from your host.</p><p><input maxlength="6" placeholder="Room code" aria-label="Room code"></p>' +
        nav(btn('connect', 'Connect', 'multi', 'hot'))
      break
    case 'direct':
      body =
        tag('Private link   /   Room ' + net.code, 'Direct invite') +
        '<p>' +
        (guest
          ? 'Paste the host’s invite. Send your reply back to the host, then return to the room.'
          : 'Create a separate invite for each pilot. Share it privately along with the room code, then paste their reply here.') +
        '</p><p>Invites contain network addresses. Share only with trusted friends.</p><p><textarea id="inbox" aria-label="Incoming invite" placeholder="' +
        (guest ? 'Paste invite' : 'Paste reply') +
        '"></textarea></p>' +
        nav(
          (guest ? '' : btn('offer', 'Create invite', 'multi', 'hot')) +
            btn('exchange', guest ? 'Make reply' : 'Accept reply', 'check', guest ? 'hot' : '') +
            '<textarea readonly id="outbox" aria-label="Outgoing invite" placeholder="Your message"></textarea>' +
            btn('copy', 'Copy message', 'exit'),
          'lobby',
          'Return to room',
        )
      break
    case 'lobby':
    case 'wait':
      body =
        tag('WebRTC  /  ' + (guest ? 'Wingmate' : 'Host'), 'Room ' + net.code) +
        '<p id="peers"></p><p>' +
        (guest
          ? 'The host chooses the sortie and launches the wing.'
          : 'Share this code with your friends. Your campaign sets the route. Each pilot brings their own ship.') +
        '</p><p>Allow a minute for the link. Some networks block direct connections.</p>' +
        nav(
          (guest
            ? ''
            : btn('netplay', 'Fly campaign', 'play', 'hot') + btn('netduel', 'Start duel', 'aim')) +
            (name === 'lobby' ? btn('direct', 'Direct invite', 'multi') : '') +
            btn('leave', 'Disconnect', 'exit'),
          '',
        )
      break
  }
  ui.innerHTML = '<section class="' + style + '">' + body + '</section>'
  if (name === 'grid') paintGrid()
  if (!keep) ui.scrollTop = 0
  focus(keep ? index : 0, device === 'pad' || device === 'keys')
  updateStatus()
}
function hints() {
  return device === 'touch'
    ? 'Left thumb to move. Right thumb to aim and fire.'
    : device === 'pad'
      ? 'Left stick to move. Right stick to shoot. RB to dash. LB to reflect shots.'
      : 'WASD to move. Hold Space to auto-aim and fire, or aim and shoot with the mouse. Shift to dash. E to reflect shots.'
}
function cost(i) {
  return (i === 4 ? 175 : 80) + save.mods[i] * 75
}
function updateStatus() {
  if (save.job) {
    let left = Math.ceil((save.job.done - Date.now()) / 1000)
    if (left <= 0) {
      let i = save.job.i
      save.mods[i]++
      save.job = null
      store()
      toast(upgrades[i][0] + ' installed • next flight')
      if (page === 'shop' || page === 'hangar') screen(page, true)
    } else {
      let t = ui.querySelector('#timer')
      if (t) t.textContent = left + 's'
    }
  }
  let d = ui.querySelector('#desc')
  if (d) d.textContent = upgrades[index]?.[1] || 'Salvage drops from destroyed ships.'
  let peers = ui.querySelector('#peers')
  if (peers && net)
    peers.textContent = guest
      ? net.ids.length
        ? 'Host connected'
        : 'Finding host…'
      : onlineCount() + ' / 4 pilots linked'
}
setInterval(updateStatus, 400)
let board,
  original,
  stage = 0,
  cols
const rotate = (m) => ((m << 1) & 15) | (m >> 3)
const reward = () => 30 + 5 * Math.min(save.stage, 12)
function neighbor(i, k) {
  if ((k === 1 && i % cols === cols - 1) || (k === 3 && i % cols === 0)) return -1
  return i + [-cols, 1, cols, -1][k]
}
function makeGrid() {
  if (stage === save.stage) return
  stage = save.stage
  cols = Math.min(6, 3 + Math.floor(stage / 3))
  let count = cols ** 2,
    seen = [0]
  board = Array(count).fill(0)
  while (seen.length < count) {
    let i = seen[Math.floor(Math.random() * seen.length)],
      k = Math.floor(Math.random() * 4),
      j = neighbor(i, k)
    if (j < 0 || j >= count || seen.includes(j)) continue
    board[i] |= 1 << k
    board[j] |= 1 << ((k + 2) % 4)
    seen.push(j)
  }
  for (let i = 0; i < count; i++)
    for (let n = Math.floor(Math.random() * 4); n > 0; n--) board[i] = rotate(board[i])
  original = [...board]
}
function paintGrid() {
  let lit = new Set([0])
  for (let i of lit)
    for (let k = 0; k < 4; k++) {
      let j = neighbor(i, k)
      if (board[i] & (1 << k) && board[j] & (1 << ((k + 2) % 4))) lit.add(j)
    }
  let el = ui.querySelector('#puzzle')
  el.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)'
  el.innerHTML = board
    .map(
      (m, i) =>
        '<button data-action="tile' +
        i +
        '" aria-label="Rotate tile ' +
        (i + 1) +
        '" class="' +
        (lit.has(i) ? 'lit' : '') +
        '"><svg viewBox="0 0 40 40">' +
        [0, 1, 2, 3]
          .map((k) =>
            m & (1 << k)
              ? '<path transform="rotate(' +
                k * 90 +
                ' 20 20)" stroke="currentColor" stroke-width="4" d="M20 21V0"/>'
              : '',
          )
          .join('') +
        '<circle cx="20" cy="20" r="' +
        (i ? 4 : 7) +
        '" fill="' +
        (i ? 'currentColor' : '#ff8143') +
        '"/></svg></button>',
    )
    .join('')
  if (lit.size === board.length) {
    sound('win')
    toast('Connected   +' + reward() + ' salvage')
    save.credits += reward()
    save.stage++
    store()
    screen('grid')
  }
}
function resetInput() {
  keys = {}
  sticks = {}
  events = {}
  mouse.fire = false
  mouse.active = false
}
function launch() {
  if (net && !net.ids.length) {
    toast('Waiting for a wingmate')
    screen('lobby')
    return
  }
  resetInput()
  assigned = [...navigator.getGamepads()].filter(Boolean).map((p) => p.index)
  let builds = net ? [build(), ...net.ids.map((id) => net.ships[id])] : Array.from({ length: party }, build)
  game = flight(flightLevel, builds, duel, innerWidth / innerHeight, duel ? 1 : save.difficulty)
  game.online = !!net
  if (challenge && !duel) {
    game.ace = true
    for (let p of game.players) {
      p.shield = 0
      p.cap = 0
      p.damage *= 2
    }
  }
  if (!duel) save.played = true
  store()
  if (net) {
    net.team = [...net.ids]
    net.team.forEach((id, i) => net.send({ type: 'start', i: i + 1, game }, id))
  }
  flightView()
}
function flightView() {
  back.className = 'flight'
  let scene = [
    'orbit',
    'graveyard',
    'orbit',
    'graveyard',
    'eclipse',
    'eclipse',
    'orbit',
    'graveyard',
    'eclipse',
    'orbit',
  ][flightLevel]
  back.style.backgroundImage = 'url(./art/' + scene + '.webp)'
  back.style.filter =
    'hue-rotate(' + [0, 0, -28, 48, 0, 285, -46, -35, 10, 0][flightLevel] + 'deg) brightness(.8)'
  screen('flight')
}
function dock(name) {
  game = null
  resetInput()
  back.style.backgroundImage = ''
  back.style.filter = ''
  screen(name)
}
function finish() {
  result = game
  if (result.end === 'won') {
    result.cash += 100
    if (result.ace) {
      result.cash *= 2
      save.medals[flightLevel] = true
    }
    save.scores[flightLevel] = Math.max(save.scores[flightLevel] || 0, result.points)
  }
  if (!duel) {
    save.credits += result.cash
    if (result.end === 'won' && save.level === flightLevel) save.level++
    if (flightLevel === routes.length) save.best = Math.max(save.best, result.points)
    store()
  }
  sound(result.end === 'lost' ? 'fail' : 'win')
  dock('result')
}
function pause() {
  if (page !== 'flight') return
  resetInput()
  if (net && !guest) net.send({ type: 'pause' })
  if (guest) net.send({ type: 'input', input: { x: 0, y: 0 } })
  screen('pause')
}
function leave() {
  net?.close()
  net = null
  guest = false
  party = 1
  duel = false
  mouse.index = 0
  dock('home')
}
function lobby(code) {
  guest = !!code
  party = 1
  if (!window.RTCPeerConnection || !crypto.subtle) {
    guest = false
    toast('WebRTC requires a secure connection')
    return
  }
  net = connect(code, build(), (msg, id) => {
    if (!net) return
    if (msg.type === 'left') {
      if (guest) {
        leave()
        toast('Host disconnected')
      } else if (game && net.team.includes(id)) {
        let i = net.team.indexOf(id) + 1
        let p = game.players[i]
        p.away = true
        if (duel) p.hp = 0
        toast('Pilot ' + (i + 1) + ' disconnected')
      }
      return
    }
    if (!guest) return
    if (msg.type === 'start') {
      resetInput()
      assigned = [...navigator.getGamepads()].filter(Boolean).map((p) => p.index)
      mouse.index = msg.i
      game = msg.game
      flightLevel = game.level
      duel = game.duel
      flightView()
    }
    if (msg.type === 'state' && game) {
      let ev = game.events
      game = msg.game
      game.events.push(...ev)
    }
    if (msg.type === 'finish' && game) {
      game = msg.game
      finish()
    }
    if (msg.type === 'gift' && game) {
      resetInput()
      screen('gift')
    }
    if (msg.type === 'pause' && game) {
      resetInput()
      screen('wait')
    }
    if (msg.type === 'resume' && game) flightView()
    if (msg.type === 'abort') dock('lobby')
  })
  screen('lobby')
}
let challenge = false,
  helpBack = 'home',
  multiBack = 'home'
function action(id) {
  if (!id) return
  sound('ok')
  if (id === 'back') {
    let dest = {
      settings: settingsBack,
      help: helpBack,
      records: 'hangar',
      shop: 'hangar',
      weapon: 'hangar',
      crew: 'hangar',
      grid: 'hangar',
      multi: multiBack,
      brief: backPage,
      join: 'multi',
      local: 'multi',
      hangar: 'home',
      pause: 'resume',
      lobby: 'leave',
      wait: 'leave',
      direct: 'lobby',
    }[page]
    if (dest === 'resume' || dest === 'leave' || dest === 'home') action(dest)
    else if (dest) screen(dest)
    return
  }
  if (id.startsWith('log')) {
    backPage = 'records'
    flightLevel = +id.slice(3)
    challenge = false
    duel = false
    screen('brief')
    return
  }
  if (id === 'ace') {
    challenge = !challenge
    screen('brief', true)
    return
  }
  if (id.startsWith('gift') && game) {
    for (let p of game.players) {
      if (id === 'gift0') p.rate = 0.74
      if (id === 'gift1' && !game.ace) {
        p.cap += 40
        p.shield = p.cap
        p.hp = p.max
      }
      if (id === 'gift2') {
        p.dc *= 0.5
        p.pc *= 0.5
        p.dash = p.pulse = 0
      }
    }
    game.gift = false
    net?.send({ type: 'resume' })
    resetInput()
    screen('flight')
    return
  }
  if (id.startsWith('tile')) {
    let i = +id.slice(4)
    board[i] = rotate(board[i])
    paintGrid()
    focus(i, device === 'pad' || device === 'keys')
    return
  }
  if (id.startsWith('mod')) {
    let i = +id.slice(3)
    if (save.mods[i] >= 4) return toast('Maximum rank')
    if (save.job) return toast('Fabricator busy')
    if (cost(i) > save.credits) return toast('Need ' + (cost(i) - save.credits) + ' more salvage')
    save.credits -= cost(i)
    save.job = { i, done: Date.now() + 20000 }
    store()
    screen('shop', true)
    return
  }
  if (id.startsWith('gun')) {
    save.weapon = +id.slice(3)
    store()
    screen('weapon', true)
    return
  }
  if (id.startsWith('crew') && id !== 'crew') {
    selectedCrew = +id.slice(4)
    let v = selectedCrew + save.level * 3
    if (!save.visits.includes(v)) {
      save.visits.push(v)
      save.credits += 15
      store()
      toast('Crew tip   +15 salvage')
    }
    screen('crew', true)
    return
  }
  switch (id) {
    case 'home':
    case 'leave':
      leave()
      return
    case 'campaign':
    case 'localplay':
    case 'netplay':
    case 'netduel':
      challenge = false
      if (id === 'localplay') party = 2
      else duel = id === 'netduel'
      if (net && !net.ids.length) {
        toast('Waiting for a wingmate')
        return
      }
      backPage =
        page === 'local' ? 'local' : page === 'lobby' ? 'lobby' : page === 'home' ? 'home' : 'hangar'
      flightLevel = save.level
      screen(!duel && save.level === routes.length && !save.ending ? 'choice' : 'brief')
      return
    case 'multi':
      if (net) {
        screen('lobby')
        return
      }
      multiBack = page
      party = 1
      break
    case 'local':
    case 'duel':
      duel = id === 'duel'
      screen('local')
      return
    case 'offer':
    case 'exchange': {
      let out = ui.querySelector('#outbox'),
        incoming = ui.querySelector('#inbox').value.trim()
      if (id === 'exchange' && !incoming) return toast(guest ? 'Paste invite first' : 'Paste reply first')
      if (out.dataset.busy) return
      out.dataset.busy = '1'
      out.placeholder = 'Connecting…'
      net
        .direct(id === 'offer' ? '' : incoming)
        .then((text) => {
          if (!out.isConnected) return
          if (!text) {
            screen('lobby')
            return
          }
          out.value = text
          out.focus()
          out.select()
          toast('Message ready')
        })
        .catch((e) => toast(e.name === 'Error' ? e.message : 'Check the invite'))
        .finally(() => {
          delete out.dataset.busy
          out.placeholder = 'Your message'
        })
      return
    }
    case 'copy': {
      let field = ui.querySelector('#outbox')
      if (!field.value) return toast('Create a message first')
      field.select()
      navigator.clipboard
        .writeText(field.value)
        .then(() => toast('Copied'))
        .catch(() => toast('Select and copy the text'))
      return
    }
    case 'host':
      lobby()
      return
    case 'connect': {
      let val = ui.querySelector('input').value.toUpperCase().trim()
      if (!/^[A-Z0-9]{6}$/.test(val)) return toast('Enter a six-character code')
      lobby(val)
      return
    }
    case 'launch':
      launch()
      return
    case 'truth':
    case 'protect':
      save.ending = id
      store()
      screen('ending')
      return
    case 'resume':
      if (net && !guest) net.send({ type: 'resume' })
      screen('flight')
      return
    case 'abort':
      net?.send({ type: 'abort' })
      dock(net ? 'lobby' : 'hangar')
      return
    case 'settings':
      settingsBack = page
      break
    case 'help':
      helpBack = page
      break
    case 'reset':
      board = [...original]
      screen('grid')
      return
    case 'quality':
    case 'music':
    case 'mute':
    case 'shake':
    case 'assist':
    case 'difficulty':
      if (id === 'quality') {
        save.quality = (save.quality + 1) % 3
        size(save)
      } else if (id === 'difficulty')
        save.difficulty = save.difficulty === 1 ? 1.35 : save.difficulty > 1 ? 0.65 : 1
      else save[id] = !save[id]
      store()
      screen(page, true)
      return
    case 'full':
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen().catch(() => toast('Fullscreen unavailable'))
      return
    case 'exit':
      location.assign('/')
      return
  }
  screen(id)
}
function activate() {
  unlock()
  volume(save, page === 'flight')
}
ui.onpointerdown = (e) => {
  device = e.pointerType === 'touch' ? 'touch' : 'mouse'
}
ui.onclick = (e) => {
  let b = e.target.closest('button')
  if (b) {
    activate()
    action(b.dataset.action)
  }
}
ui.onpointerover = (e) => {
  let b = e.target.closest('button')
  if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) {
    focus(buttons().indexOf(b), false)
    sound('tap')
    updateStatus()
  }
}
function move(n) {
  focus(index + n)
  sound('tap')
  updateStatus()
}
function select() {
  action(buttons()[index]?.dataset.action)
}
function menu(k) {
  let delta = page === 'grid' && index < cols ** 2 ? cols : 1
  if (['ArrowDown', 'KeyS'].includes(k)) move(delta)
  if (['ArrowUp', 'KeyW'].includes(k)) move(-delta)
  if (['ArrowLeft', 'KeyA'].includes(k)) move(-1)
  if (['ArrowRight', 'KeyD'].includes(k)) move(1)
  if (k === 'Enter' || k === 'Space') select()
  if (k === 'Escape') action('back')
}
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.target.tagName === 'TEXTAREA' && e.code !== 'Escape') return
  if (e.target.tagName === 'INPUT' && e.code !== 'Escape') {
    if (e.code === 'Enter') action('connect')
    return
  }
  if (e.code === 'Tab') {
    e.preventDefault()
    move(e.shiftKey ? -1 : 1)
    return
  }
  if (
    ![
      'KeyW',
      'KeyS',
      'KeyA',
      'KeyD',
      'KeyE',
      'ShiftLeft',
      'ShiftRight',
      'Slash',
      'Period',
      'Comma',
      'Enter',
      'Escape',
      'Space',
      'ArrowLeft',
      'ArrowUp',
      'ArrowRight',
      'ArrowDown',
      'KeyP',
    ].includes(e.code)
  )
    return
  e.preventDefault()
  if (e.repeat) return
  activate()
  if (page === 'flight') {
    if (device === 'touch') device = 'keys'
    if (e.code === 'Escape' || e.code === 'KeyP') pause()
    else {
      keys[e.code] = 1
      events[e.code] = 1
    }
  } else {
    device = 'keys'
    menu(e.code)
  }
})
window.addEventListener('keyup', (e) => delete keys[e.code])
window.addEventListener('blur', () => {
  resetInput()
  if (!net) pause()
})
window.onresize = () => size(save)
window.addEventListener('pagehide', () => {
  if (net) leave()
})
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  if (page !== 'flight') return
  activate()
  let x = e.clientX,
    y = e.clientY
  if (x > innerWidth - 65 && y < 66) {
    pause()
    return
  }
  canvas.setPointerCapture(e.pointerId)
  if (e.pointerType === 'touch') {
    device = 'touch'
    const data = controls()
    for (let k of ['dash', 'pulse'])
      if (Math.hypot(x - data[k][0], y - data[k][1]) < data.r * 0.68) {
        events[k] = 1
        return
      }
    let k = x < innerWidth / 2 ? 'left' : 'right'
    sticks[k] = { x, y, dx: 0, dy: 0, id: e.pointerId }
  } else {
    device = 'mouse'
    Object.assign(mouse, { x, y, active: true })
    if (e.button === 2) events.pulse = 1
    else mouse.fire = true
  }
}
canvas.onpointermove = (e) => {
  if (page !== 'flight') return
  if (e.pointerType !== 'touch') {
    device = 'mouse'
    Object.assign(mouse, { active: true, x: e.clientX, y: e.clientY })
    return
  }
  for (let s of Object.values(sticks))
    if (s.id === e.pointerId) {
      let x = e.clientX - s.x,
        y = e.clientY - s.y,
        len = Math.max(controls().r * 0.65, Math.hypot(x, y))
      s.dx = x / len
      s.dy = y / len
    }
}
canvas.onpointerup = canvas.onpointercancel = (e) => {
  if (e.pointerType !== 'touch') mouse.fire = false
  for (let k in sticks) if (sticks[k].id === e.pointerId) delete sticks[k]
}
function pads() {
  for (let p of navigator.getGamepads())
    if (p) {
      let b = (n) => p.buttons[n]?.pressed
      let now = [
        b(0),
        b(1),
        b(9),
        b(12) || p.axes[1] < -0.6,
        b(13) || p.axes[1] > 0.6,
        b(14) || p.axes[0] < -0.6,
        b(15) || p.axes[0] > 0.6,
        b(5),
        b(4),
      ]
      now.forEach((on, i) => {
        if (on && !lastPad[p.index]?.[i]) {
          activate()
          device = 'pad'
          if (page === 'flight') {
            if (i === 2) pause()
            return
          }
          if (i === 2 && page === 'pause') action('resume')
          else if (i < 7)
            menu(['Enter', 'Escape', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][i])
        }
      })
      lastPad[p.index] = now
      if (!assigned.includes(p.index)) assigned.push(p.index)
    }
}
function input(i) {
  let p = game.players[guest ? mouse.index : i],
    x = 0,
    y = 0,
    fire = false,
    auto = false,
    aim = null,
    dash = false,
    pulse = false
  if (i === 0) {
    x = (keys.KeyD || 0) - (keys.KeyA || 0)
    y = (keys.KeyS || 0) - (keys.KeyW || 0)
    if (party === 1) {
      x += !!keys.ArrowRight - !!keys.ArrowLeft
      y += !!keys.ArrowDown - !!keys.ArrowUp
    }
    if (mouse.active) {
      let [u, v] = world(mouse.x, mouse.y)
      aim = Math.atan2(v - p.y, u - p.x)
      fire = mouse.fire
    }
    if (sticks.left) {
      x = sticks.left.dx
      y = sticks.left.dy
    }
    if (sticks.right) {
      let { dx, dy } = sticks.right
      if (Math.hypot(dx, dy) > 0.13) {
        aim = Math.atan2(dy, dx)
        fire = true
      } else auto = true
    }
    auto = auto || !!keys.Space
    dash = !!(events.dash || events.ShiftLeft || events.ShiftRight)
    pulse = !!(events.pulse || events.KeyE)
  } else {
    x = !!keys.ArrowRight - !!keys.ArrowLeft
    y = !!keys.ArrowDown - !!keys.ArrowUp
    auto = !!keys.Slash
    dash = !!events.Period
    pulse = !!events.Comma
  }
  let pad = navigator.getGamepads()[assigned[party === 2 && assigned.length === 1 ? i - 1 : i]]
  if (pad) {
    let [u, v, a, b] = pad.axes
    if (Math.hypot(u, v) > 0.16) {
      x = u
      y = v
      device = 'pad'
    }
    if (Math.hypot(a, b) > 0.26) {
      aim = Math.atan2(b, a)
      fire = true
      device = 'pad'
    }
    auto = auto || pad.buttons[7]?.pressed
    dash = dash || pad.buttons[5]?.pressed
    pulse = pulse || pad.buttons[4]?.pressed
  }
  return { x, y, auto: auto || (!fire && save.assist), aim, fire, dash, pulse }
}
let prev = performance.now(),
  lag = 0,
  packet = 0
function frame(now) {
  const dt = Math.min(0.06, (now - prev) / 1000)
  prev = now
  pads()
  if (game && page === 'flight') {
    packet += dt
    if (!guest) {
      let cmd = game.players.map((p, i) =>
        net && i
          ? p.away
            ? { x: (game.players[0].x - p.x + 100) / 180, y: (game.players[0].y - p.y) / 180, auto: true }
            : net.inputs[net.team[i - 1]]
          : input(i),
      )
      lag += dt
      if (lag >= 1 / 120) events = {}
      while (lag >= 1 / 120) {
        tick(game, cmd, 1 / 120)
        lag -= 1 / 120
      }
      if (net && packet >= 0.04) {
        packet = 0
        net.send(
          { type: 'state', game },
          net.team.filter((id) => net.ids.includes(id)),
        )
      }
      if (game.gift) {
        resetInput()
        net?.send({ type: 'gift' })
        screen('gift')
      }
      if (game.timer > 0.88) {
        net?.send(
          { type: 'finish', game },
          net.team.filter((id) => net.ids.includes(id)),
        )
        finish()
      }
    } else if (packet >= 0.025) {
      net.send({ type: 'input', input: input(0) })
      packet = 0
      events = {}
    }
  }
  if (!game || page === 'flight') draw(game, dt, save, device, mouse, sticks)
  requestAnimationFrame(frame)
}
size(save)
screen('home')
requestAnimationFrame(frame)
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {})
