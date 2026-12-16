// Manual, one-use signaling. No account or matchmaking server. Only the host
// talks to each guest, and a seat is held until the offer is used or cancelled.
const NS = 'brinewake:'
const prefix = type => NS + (type === 'offer' ? 'invite.' : 'reply.')
const invalid = 'That code looks incomplete. Copy the whole code and try again.'
const unsupported = 'Use a recent version of Chrome on a secure connection for online play.'
const noRoute = 'No direct route. Try a fresh invite on the same Wi-Fi, or switch networks.'
const timeout = 'Connection timed out. Use a new invite and exchange both codes promptly.'

function compress(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Response(stream).arrayBuffer()
}

async function expand(bytes, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
    .pipeThrough(new TextDecoderStream()).getReader()
  let text = ''
  for (;;) {
    const {value, done} = await reader.read()
    if (done) return text
    text += value
    if (text.length > limit) { await reader.cancel(); throw invalid }
  }
}

async function encode({type, sdp}, ticket) {
  const bytes = new Uint8Array(await compress(sdp))
  return prefix(type) + ticket + '.' + btoa(String.fromCharCode(...bytes))
    .replaceAll('/', '_').replaceAll('+', '-').replace(/=+$/, '')
}

async function decode(source, type, expected) {
  const code = source.replace(/\s/g, '')
  if (!code.startsWith(prefix(type)))
    throw type === 'offer' ? 'Paste an invite from the host.' : 'Paste the reply from your friend.'
  const [ticket, body, extra] = code.slice(prefix(type).length).split('.')
  if (!body || extra != null || !/^[0-9a-f]{12}$/.test(ticket)) throw invalid
  if (expected && ticket !== expected) throw 'That reply belongs to another invite.'
  try {
    const bytes = Uint8Array.from(atob(body.replaceAll('_', '/').replaceAll('-', '+')), c => c.charCodeAt(0))
    const sdp = await expand(bytes, 24000)
    if (!sdp.startsWith('v=0') || !sdp.includes('m=application ') || !sdp.includes('a=candidate:')) throw invalid
    return {ticket, description: {type, sdp}}
  } catch { throw invalid }
}

async function gather(pc) {
  await pc.setLocalDescription()
  // Waiting indefinitely for STUN would also prevent a LAN-only game.
  await new Promise(resolve => {
    const finish = () => {
      clearTimeout(limit)
      pc.removeEventListener('icegatheringstatechange', check)
      resolve()
    }
    const check = () => { if (pc.iceGatheringState === 'complete') finish() }
    const limit = setTimeout(finish, 3600)
    pc.addEventListener('icegatheringstatechange', check)
    check()
  })
  if (!pc.localDescription?.sdp.includes('a=candidate:')) throw noRoute
}

const style = `
:host{all:initial}
*{box-sizing:border-box}
dialog{
  color-scheme:dark;
  --paper:#fff2d8;--gold:#ffd78e;--mint:#8de4cf;--soft:#b6c9c8;
  position:fixed;inset:0;margin:auto;width:min(30em,94vw);max-width:none;
  max-height:min(94dvh,calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 16px));
  padding:clamp(14px,3.5vw,26px);
  background:linear-gradient(#152933,#0b161f 75%);
  border:1px solid #cea361;box-shadow:0 0 0 3px #071116,0 0 0 4px #715734,inset 0 0 0 4px #0a161d;
  color:var(--paper);font:clamp(18px,1.86vmin,32px)/1.4 Harbor,system-ui,sans-serif;
  overflow:auto;overscroll-behavior:contain;touch-action:pan-y;
}
dialog::backdrop{background:#01070bc9}
header,.line{display:flex;gap:.65em;align-items:center}
header{border-bottom:1px solid #516164;padding-bottom:.8em}
svg{flex-shrink:0;width:2.1em}
h2{font:600 1.35em/1.2 Mariner,Georgia,serif;letter-spacing:.012em;margin:0}
p{color:var(--soft);font-size:.94em;margin:.9em 0}
small,.tag{display:block;font:600 .72em/1.45 Harbor,system-ui,sans-serif;letter-spacing:.13em;text-transform:uppercase;color:var(--gold)}
button,textarea{font:inherit;color:inherit;border:1px solid #567075;border-radius:0;padding:.65em;width:100%;margin:0;touch-action:manipulation}
button{cursor:pointer;min-height:44px;font-weight:bold;font-size:.97em;line-height:1.25;background:#233c46;color:var(--paper);box-shadow:inset 0 -3px #0003}
button:hover{filter:brightness(1.2)}
button:active{transform:translateY(1px)}
button:focus-visible,.pad button:focus,textarea:focus{outline:2px solid #ffdd8d;outline-offset:2px}
button.main{background:#e6b766;border-color:#ffdb8c;color:#171a1c}
button.danger{color:#ffb7a7;background:#372327;border-color:#93605b;margin-top:1em}
button.dismiss{margin-left:auto;min-width:44px;width:2em;padding:0;font-size:1.22em;background:none;border-color:#53666a;box-shadow:none}
label{display:block;margin:1em 0 .5em}
textarea{resize:none;background:#061218;color:var(--mint);font-size:max(16px,.85em);min-width:0;height:3.8em;line-height:1.3;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text;touch-action:auto;font-family:monospace}
textarea::placeholder{color:#8fa4a8}
.line button{max-width:max-content;min-height:3em}
footer{color:#99b4b9;font-size:.82em;margin-top:1em}
output{display:block;font-size:.92em;color:var(--mint);margin:.8em 0 0}
output:empty{display:none}
.warn{color:#ffb7a7}
.slots{color:var(--mint);font-weight:bold;margin:1em 0}
.rule{display:flex;align-items:center;gap:1em;margin:1.1em 0 .7em}
.rule:before,.rule:after{content:'';height:1px;flex:1;background:#516164}
section>button{margin-top:.7em}
@media(max-width:380px){h2{font-size:1.16em}dialog{font-size:16px}}
@media(max-height:460px){
  dialog{width:min(40em,94vw);padding:12px 18px;font-size:16px}
  header{padding-bottom:.3em}h2{font-size:1.2em}p,label,section>button,.rule,footer{margin:.5em 0}
  textarea{height:2.8em;white-space:pre;overflow:hidden}
  section{display:grid;column-gap:1em;grid-template-columns:1fr 1fr}
  section>*{grid-column:1/-1;min-width:0}
  section>button:has(+button){grid-column:1}
  section>button+button{grid-column:2}
}
@media(max-height:460px) and (min-width:560px){
  section.home:has(.rule)>p{grid-column:1;grid-row:1/3;align-self:center}
  section.home:has(.rule)>button[data-do=invite]{grid-column:1;grid-row:3}
  section.home:has(.rule)>.rule{grid-column:2;grid-row:1}
  section.home:has(.rule)>.line{grid-column:2;grid-row:2}
  section.home:has(.rule)>button[data-do=reply]{grid-column:2;grid-row:3}
  section.offer>label:first-child,section.offer>.line:nth-child(2){grid-column:1}
  section.offer>label:nth-child(3){grid-column:2;grid-row:1}
  section.offer>.line:nth-child(4){grid-column:2;grid-row:2}
}
`
const lantern = `<svg aria-hidden="true" viewBox="0 0 24 30" shape-rendering="crispEdges">
 <path fill="#bf8a4f" fill-rule="evenodd" d="M9 0h6v2h2v4h-2V2H9v4H7V2h2ZM8 6h8v2h3v2h2v2H3v-2h2V8h3ZM5 12h2v12H5zm12 0h2v12h-2ZM4 24h16v3h-2v2H6v-2H4z"/>
 <path fill="#29565b" d="M7 12h10v12H7z"/>
 <path fill="#f6cf85" d="M8 6h5v2H8zM5 8h4v2H5zM4 24h10v2H4zM5 12h2v7H5z"/>
 <path fill="#6bd0ae" d="M11 13h2v2h2v3h1v4h-2v2h-4v-2H8v-4h2v-2h1z"/>
 <path fill="#fdffdc" d="M11 17h2v2h1v3h-4v-3h1z"/>
</svg>`

export class Crew {
  role = 'solo'
  id = 0
  visible = false
  peers = new Map()
  pending = null
  serial = 0
  phase = 'home'
  busy = false
  error = ''
  constructor(events = {}) {
    this.events = events
    const host = document.createElement('div')
    const root = host.attachShadow({mode:'open'})
    root.innerHTML = `<style>${style}</style>
    <dialog aria-labelledby="title">
      <header>${lantern}<div><small>Brinewake</small><h2 id="title">Online crew</h2></div>
        <button class="dismiss" aria-label="Back to game" title="Back to game" data-do="hide">×</button>
      </header>
      <section></section><output aria-live="polite"></output><footer></footer>
    </dialog>`
    document.body.append(host)
    this.root = root
    this.dialog = root.querySelector('dialog')
    this.dialog.addEventListener('cancel', e => { e.preventDefault(); this.hide() })
    this.dialog.addEventListener('keydown', e => e.stopPropagation())
    this.dialog.addEventListener('pointerdown', () => this.dialog.classList.remove('pad'))
    this.dialog.addEventListener('click', e => {
      const action = e.target.dataset.do
      if (action) this[action]()
    })
  }
  available(id) {
    return id >= 1 && id <= 3 && !this.peers.has(id) && this.pending?.id !== id && this.role !== 'guest'
  }
  slot() {
    return [1,2,3].find(i => this.available(i) && (this.events.canInvite?.(i) ?? true))
  }
  open() {
    if (this.visible) return
    this.visible = true
    this.draw()
    this.dialog.showModal()
    this.focus()
    this.events.onPanel?.(true)
  }
  hide() {
    if (!this.visible) return
    this.visible = false
    this.dialog.close()
    this.events.onPanel?.(false)
  }
  focus() {
    const target = this.root.querySelector('section button,section textarea:not([readonly])')
    target?.focus({preventScroll:true})
    this.dialog.scrollTop = 0
  }
  navigate(key) {
    if (!this.visible) return
    this.dialog.classList.add('pad')
    if (key === 'back') return this.hide()
    const list = Array.from(this.root.querySelectorAll('button,textarea:not([readonly])'))
    const pos = list.indexOf(this.root.activeElement)
    if (key === 'accept') {
      if (list[pos]?.nodeName === 'TEXTAREA') this.paste()
      else list[pos]?.click()
    } else if (key === 'up' || key === 'down') {
      list[(pos + (key === 'up' ? -1 : 1) + list.length) % list.length].focus()
    }
  }
  status(message, warning = false) {
    const out = this.root.querySelector('output')
    out.textContent = message
    out.classList.toggle('warn', warning)
    if (this.visible && message) out.scrollIntoView({block:'nearest'})
  }
  draw() {
    const button = (action, name, css='') => `<button data-do="${action}" class="${css}">${name}</button>`
    const code = label => `<label for="code">${label}</label>
      <div class="line"><textarea id="code" readonly spellcheck="false"></textarea>${button('copy','Copy','main')}</div>`
    const input = noun => `<div class="line"><textarea id="input" maxlength="12000" autocapitalize="none" autocomplete="off"
      spellcheck="false" aria-label="${noun} code" placeholder="Paste ${noun} code…"></textarea>${button('paste','Paste')}</div>`
    const cancel = button('cancel','Cancel invite')
    const end = this.role === 'guest' ? 'Leave crew' : 'End online session'
    let html, detail = 'Share codes privately. Direct connections may reveal IP addresses to friends and can fail on restricted networks.'
    switch (this.phase) {
      case 'gathering':
        html = '<p>Finding a route… This takes a few seconds.</p>' + cancel
        break
      case 'offer':
        html = code('1. Send this invite to one friend.') +
          '<label for="input">2. Paste their reply here.</label>' + input('reply') +
          button('connect','Connect friend','main') + cancel
        detail = 'Keep this tab open. You can return to the game while you wait.'
        break
      case 'reply':
        html = code('Send this reply to your host.') + '<p>Waiting for the host to paste your reply and connect…</p>' + cancel
        detail = 'Keep this tab open until your host connects.'
        break
      case 'connecting':
        html = '<p>Connecting to your friend…</p>' + cancel
        break
      case 'confirm':
        html = `<p>${this.role === 'guest' ? 'Return to your own world?' : 'Disconnect all online friends?'}</p>` +
          button('resume','Stay connected','main') + button('close',end,'danger')
        detail = ''
        break
      default:
        if (!window.RTCPeerConnection || !window.CompressionStream || !window.DecompressionStream) {
          html = '<p>' + unsupported + '</p>'
          detail = ''
        } else if (this.role === 'guest') {
          html = '<p class="slots">Connected as player ' + (this.id+1) + '</p>' +
            button('hide','Return to game','main') + button('confirm',end,'danger')
          detail = 'Your host keeps this world’s progress.'
        } else {
          const free = this.slot()
          html = this.role === 'host' ?
            '<p class="slots">Hosting · ' + this.peers.size + ' online friend' + (this.peers.size > 1 ? 's' : '') + '</p>' :
            '<p>Invite up to three friends. Each needs a separate code.</p>'
          html += free ? button('invite', this.role === 'host' ? 'Invite another friend' : 'Create invite','main') :
            '<p>The crew is full.</p>'
          html += this.role === 'host' ? button('confirm',end,'danger') :
            '<div class="rule tag">Or join a friend</div>' + input('invite') + button('reply','Create reply')
        }
    }
    const content = this.root.querySelector('section')
    content.className = this.phase
    content.innerHTML = html
    this.root.querySelector('footer').textContent = detail
    const box = this.root.querySelector('#code')
    if (box) {
      box.value = this.pending.code
      box.onclick = () => box.select()
    }
    this.status(this.error, true)
    if (this.visible && this.dialog.open) this.focus()
  }
  async copy() {
    const box = this.root.querySelector('#code')
    box.select()
    try { await navigator.clipboard.writeText(box.value) }
    catch {
      if (!document.execCommand('copy')) return this.status('Code selected. Use your device’s Copy command.', true)
    }
    if (box.isConnected) this.status('Code copied. Send it in a private message.')
  }
  async paste() {
    const field = this.root.querySelector('#input')
    field.focus()
    try {
      field.value = (await navigator.clipboard.readText()).slice(0,12000)
      if (field.isConnected) this.status(field.value ? '' : 'Clipboard empty. Copy the full code first.', true)
    } catch {
      if (field.isConnected) this.status('Paste into the field with your keyboard or touch menu.', true)
    }
  }
  show(phase, error='') {
    this.error = error
    this.phase = phase
    this.draw()
  }
  confirm() { this.show('confirm') }
  resume() { this.show('home') }
  cancel() {
    if (this.pending) this.drop(this.pending)
    else this.resume()
  }
  async invite() {
    const id = this.slot()
    if (this.pending || !id || this.busy) return
    const ticket = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => n.toString(16).padStart(2,'0')).join('')
    await this.prepare(id, ticket)
  }
  async read(type, ticket) {
    if (this.busy) return
    const field = this.root.querySelector('#input')
    this.busy = true
    try {
      const parsed = await decode(field.value, type, ticket)
      if (field.isConnected) return parsed
    } catch (e) {
      if (field.isConnected) { field.select(); this.status(typeof e === 'string' ? e : invalid,true) }
    } finally { this.busy = false }
  }
  async reply() {
    const parsed = await this.read('offer')
    if (!parsed || this.pending || this.role !== 'solo') return
    await this.prepare(0, parsed.ticket, parsed.description)
  }
  async prepare(id, ticket, offer) {
    const peer = this.pending = {id, ticket, rx:0}
    this.show('gathering')
    try {
      this.setup(peer)
      if (offer) await peer.pc.setRemoteDescription(offer)
      await gather(peer.pc)
      peer.code = await encode(peer.pc.localDescription, ticket)
      if (peer !== this.pending) return
      this.show(id ? 'offer' : 'reply')
    } catch (e) {
      this.drop(peer, typeof e === 'string' ? e : (offer ? invalid : unsupported))
    }
  }
  async connect() {
    const peer = this.pending
    const parsed = await this.read('answer', peer.ticket)
    if (!parsed || peer !== this.pending) return
    this.show('connecting')
    peer.timer = setTimeout(() => this.drop(peer, timeout), 26000)
    try { await peer.pc.setRemoteDescription(parsed.description) }
    catch { this.drop(peer, invalid) }
  }

  // Both channels are negotiated explicitly. Events are ordered and reliable.
  // Late or lost snapshots must not hold back the next pose or analog input.
  setup(peer) {
    const pc = peer.pc = new RTCPeerConnection({
      iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]
    })
    const events = peer.events = pc.createDataChannel(NS + 'crew', {negotiated:true, id:0})
    const motion = peer.motion = pc.createDataChannel(NS + 'motion', {negotiated:true, id:1, ordered:false, maxRetransmits:0})
    const fail = () => this.drop(peer, peer.joined ? 'Connection lost. Rejoin with a new invite.' : noRoute)
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') fail()
      if (pc.connectionState === 'disconnected') peer.grace ??= setTimeout(fail, 12000)
      if (pc.connectionState === 'connected') { clearTimeout(peer.grace); peer.grace = null }
    }
    events.onclose = motion.onclose = fail
    events.onopen = () => {
      if (peer.id && !peer.closed) events.send('seat' + peer.id)
    }
    events.onmessage = ({data}) => {
      if (peer.closed) return
      if (data === 'leave') return this.drop(peer, peer.id ? '' : 'The host ended the session.')
      if (!peer.joined) {
        if (peer !== this.pending) return
        if (!peer.id && /^seat[123]$/.test(data)) {
          this.id = Number(data[4])
          events.send('ready')
        } else if (!peer.id || data !== 'ready') return fail()
        clearTimeout(peer.timer)
        this.pending = null
        this.peers.set(peer.id, peer)
        peer.joined = true
        this.role = peer.id ? 'host' : 'guest'
        this.hide()
        this.resume()
        this.events.onJoin?.(peer.id)
        // Gate outgoing motion until the other side has received onJoin's
        // initial state over the ordered channel.
        if (!peer.closed) events.send('live')
        return
      }
      if (data === 'live') { events.send('ack'); return }
      if (data === 'ack') { peer.canStream = true; return }
      this.receive(peer, data, true)
    }
    motion.binaryType = 'arraybuffer'
    motion.onmessage = async ({data}) => {
      if (data instanceof ArrayBuffer) {
        if (peer.id || peer.expanding || data.byteLength > 240000) return
        peer.expanding = true
        try { data = await expand(data, 240000) }
        catch { return }
        finally { peer.expanding = false }
      }
      if (peer.joined && !peer.closed) this.receive(peer, data, false)
    }
  }
  receive(peer, data, reliable) {
    if (typeof data !== 'string' || data.length > (peer.id ? 8192 : 240000)) return
    let msg
    try { msg = JSON.parse(data) } catch { return }
    if (!reliable) {
      if (!Array.isArray(msg) || !Number.isSafeInteger(msg[0]) || msg[0] <= peer.rx) return
      peer.rx = msg[0]
      msg = msg[1]
    }
    if (msg && typeof msg === 'object') this.events.onData?.(peer.id, msg)
  }
  write(peer, payload, reliable) {
    const ch = reliable ? peer.events : peer.motion
    if (ch.readyState !== 'open') return false
    if (!reliable && (!peer.canStream || ch.bufferedAmount > 24000)) return false
    if (ch.bufferedAmount > 512000) { this.drop(peer, timeout); return false }
    try {
      ch.send(payload)
      return true
    } catch {
      if (reliable) this.drop(peer, 'Could not send game data. Please reconnect.')
      return false
    }
  }
  send(id, obj, reliable = true) {
    const peer = this.peers.get(id)
    return !!peer && this.write(peer, JSON.stringify(reliable ? obj : [++this.serial, obj]), reliable)
  }
  async broadcast(obj, reliable = false) {
    if (!this.peers.size) return
    const recipients = Array.from(this.peers.values())
    let payload = JSON.stringify(reliable ? obj : [++this.serial, obj])
    // Large snapshots fragment over many packets. Compress once for the
    // entire crew and bound work even if the browser is in the background.
    if (!reliable && this.role === 'host' && payload.length > 3000) {
      if (this.compressing) return
      this.compressing = true
      try { payload = await compress(payload) }
      catch { /* plain JSON also works */ }
      finally { this.compressing = false }
    }
    for (const peer of recipients) this.write(peer, payload, reliable)
  }
  drop(peer, reason = '') {
    if (peer.closed) return
    peer.closed = true
    clearTimeout(peer.grace)
    clearTimeout(peer.timer)
    peer.pc?.close()
    if (this.pending === peer) {
      this.pending = null
      this.show('home',reason)
      return
    }
    this.peers.delete(peer.id)
    if (!this.peers.size) { this.role = 'solo'; this.id = 0 }
    if (!this.pending) this.show('home',reason)
    if (peer.id) this.events.onLeave?.(peer.id)
    else this.events.onClose?.(reason)
  }
  close() {
    const host = this.role === 'host'
    if (this.pending) this.drop(this.pending)
    for (const peer of this.peers.values()) {
      if (peer.events.readyState === 'open') peer.events.send('leave')
      this.drop(peer)
    }
    this.hide()
    if (host) this.events.onClose?.()
  }
}
