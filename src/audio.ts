import { assetURL } from './asset'
import type { Battle, BattleEvent } from './game/battle'
import { clamp, distance, Random } from './game/math'
import type { Profile } from './profile'
import type { Call } from './radio'

const files = {
  radio: 'radio.mp3', orders:'orders.mp3', rail:'rail.mp3',
  carbine: 'carbine.wav', heavy: 'heavy.wav', blast: 'blast.wav',
  eject: 'eject.wav', bolt: 'bolt.wav', score: 'raid.mp3', siege:'siege.mp3', rotors:'rotors.mp3', flyby:'flyby.mp3',
} as const
type Clip = keyof typeof files
type MixState = 'menu' | 'battle' | 'pause' | 'end'
type Score='score'|'siege'

export function scoreFor(b:Battle):Score {
  if(b.waves) return b.waves.wave%5===0 || b.waves.wave%5>=3 ? 'siege':'score'
  return b.armor || b.train || b.level.id==='harbor' ? 'siege':'score'
}

/** Shared buses for one-shots, score and master mute. The score stays in phase across pauses. */
export class Mixer {
  private ctx?: AudioContext
  private master!: GainNode
  private bed!: GainNode
  private radio!: GainNode
  private speaker?:AudioBufferSourceNode
  private effects!: GainNode
  private music!: GainNode
  private score:Score='score'
  private requested=false
  private track?:{name:Score;source:AudioBufferSourceNode;volume:GainNode}
  private cueStart:Partial<Record<Score,number>>={}
  private rotors!: GainNode
  private rotorLevel = 0
  private rail?:{source:AudioBufferSourceNode;gain:GainNode;pan:StereoPannerNode}
  private filter!: BiquadFilterNode
  private clips = new Map<Clip,AudioBuffer>()
  private noise!: AudioBuffer
  private mode: MixState = 'menu'
  private rng = new Random(34)
  private lastImpact = 0
  private lastMetal = -1
  private lastEnemy = 0

  constructor(private profile: Profile) {
    const unlock = () => {
      if (!window.AudioContext) return
      if (!this.ctx) this.start()
      if (this.ctx?.state === 'suspended') void this.ctx.resume()
    }
    window.addEventListener('pointerdown',unlock,{capture:true})
    window.addEventListener('pointerup',unlock,{capture:true})
    window.addEventListener('keydown',unlock,{capture:true})
    window.addEventListener('click',unlock,{capture:true})
    document.addEventListener('visibilitychange',()=>this.update())
    document.addEventListener('pointerover', e => {
      if (e.target instanceof Element && e.target.matches('button') && e.pointerType==='mouse') {
        this.tick(1380,.022,.032)
      }
    })
    document.addEventListener('click', e => {
      if (e.target instanceof Element && e.target.closest('button')) {
        this.tick(741,.05,.044)
        this.play('eject',.127,1.48)
      }
    },true)
  }

  private start() {
    const ctx = this.ctx = new AudioContext({latencyHint:'interactive'})
    const ceiling = ctx.createDynamicsCompressor()
    ceiling.threshold.value = -11
    ceiling.knee.value = 11
    ceiling.ratio.value = 5
    ceiling.attack.value = .004
    ceiling.release.value = .18
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ceiling).connect(ctx.destination)
    this.bed = ctx.createGain()
    this.bed.connect(this.master)
    this.radio = ctx.createGain()
    this.radio.connect(this.master)
    this.effects = ctx.createGain()
    this.effects.connect(this.bed)
    this.rotors = ctx.createGain()
    this.rotors.gain.value = 0
    this.rotors.connect(this.effects)
    this.music = ctx.createGain()
    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.Q.value = .25
    this.music.connect(this.filter).connect(this.bed)
    this.noise = ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = this.rng.range(-1,1)
    this.update()
    for (const name of Object.keys(files) as Clip[]) {
      if(name==='siege') continue
      this.load(name).catch(()=>console.warn('Sound unavailable:',name))
    }
    this.cue()
  }

  private async load(name:Clip) {
    const ctx = this.ctx!
    const url = assetURL('audio/'+files[name])
    const res = await fetch(url)
    if (!res.ok) throw new Error(res.statusText)
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer())
    this.clips.set(name,buffer)
    if(name==='score' || name==='siege') this.cue()
    if (name === 'rotors') {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(this.rotors)
      source.start()
    }
  }

  /** Defer the second score until its first deployment. Transitions out
   * of the briefing and between waves keep just one active music loop. */
  private cue() {
    const ctx=this.ctx
    if(!ctx) return
    if(this.score==='siege' && !this.requested) {
      this.requested=true
      this.load('siege').catch(()=>console.warn('Sound unavailable: siege'))
    }
    const name=this.clips.has(this.score)?this.score:'score'
    const buffer=this.clips.get(name)
    if(!buffer || this.track?.name===name) return
    const now=ctx.currentTime
    if(this.track) {
      this.track.volume.gain.setTargetAtTime(0,now,.081)
      this.track.source.stop(now+.53)
    }
    const source=ctx.createBufferSource(),volume=ctx.createGain()
    source.buffer=buffer
    source.loop=true
    volume.gain.value=0
    volume.gain.setTargetAtTime(1,now,.184)
    source.connect(volume).connect(this.music)
    this.cueStart[name]??=now
    source.start(now,(now-this.cueStart[name])%buffer.duration)
    this.track={name,source,volume}
  }

  update(state: MixState = this.mode,battle?:Battle) {
    if(state==='menu') this.score='score'
    if(battle) this.score=scoreFor(battle)
    this.cue()
    if (state==='pause' || state==='menu') this.stopRadio()
    this.mode = state
    if (!this.ctx) return
    const now = this.ctx.currentTime
    const live = state === 'battle'
    if (!live) {
      this.hover(0)
      this.railway()
    }
    const silence = this.profile.muted || document.hidden
    this.master.gain.setTargetAtTime(silence ? 0 : .887,now,.019)
    this.effects.gain.setTargetAtTime(this.profile.effects,now,.021)
    this.radio.gain.setTargetAtTime(this.profile.radio,now,.021)
    this.music.gain.setTargetAtTime(this.profile.music * (live ? .74 : state==='menu' ? .37 : .245),now,.23)
    this.filter.frequency.setTargetAtTime(live ? 17200 : state==='menu' ? 3400 : 884,now,.19)
  }

  stopRadio() {
    if (!this.ctx || !this.speaker) return
    const now=this.ctx.currentTime
    this.speaker.stop(now)
    this.speaker=undefined
    this.bed.gain.cancelScheduledValues(now)
    this.bed.gain.setTargetAtTime(1,now,.04)
  }

  transmit(call:Call) {
    const ctx=this.ctx, buffer=this.clips.get(call.bank)
    if (!ctx || !buffer || this.profile.radio===0 || this.profile.muted) return
    this.stopRadio()
    const now=ctx.currentTime
    const source=this.speaker=ctx.createBufferSource()
    source.buffer=buffer
    source.connect(this.radio)
    // Lower the score and effects before the first syllable.
    this.bed.gain.setTargetAtTime(.54,now,.036)
    this.bed.gain.setTargetAtTime(1,now+call.duration-.13,.128)
    this.wind(2518,.105,.39,865)
    this.tick(1783,.071,.11,1783)
    source.start(now,call.start,call.duration)
    source.onended=()=>{
      if (this.speaker!==source) return
      this.speaker=undefined
      this.wind(1379,.123,.247,714)
    }
  }

  hover(volume:number) {
    if (!this.ctx || volume === this.rotorLevel) return
    this.rotorLevel = volume
    this.rotors.gain.setTargetAtTime(volume,this.ctx.currentTime,.245)
  }

  railway(b?:Battle) {
    const ctx=this.ctx, clip=this.clips.get('rail')
    if(!ctx || !clip) return
    const now=ctx.currentTime
    if(!b?.train || !b.train.remaining) {
      if(this.rail) {
        this.rail.gain.gain.setTargetAtTime(0,now,.045)
        this.rail.source.stop(now+.28)
        this.rail=undefined
      }
      return
    }
    if(!this.rail) {
      const gain=ctx.createGain(), source=ctx.createBufferSource(), pan=ctx.createStereoPanner()
      source.buffer=clip
      source.loop=true
      gain.gain.value=0
      source.connect(pan).connect(gain).connect(this.effects)
      source.start()
      this.rail={source,gain,pan}
    }
    const {pan,gain,source}=this.rail
    const engine=b.train.cars[0]
    const {x,z}=b.player
    const proximity=1-clamp(Math.hypot(x-engine.x,z-engine.z)/40,0,1)
    pan.pan.setTargetAtTime(clamp((engine.x-x)*.064,-.78,.78),now,.117)
    source.playbackRate.setTargetAtTime(.673+Math.abs(b.train.speed)*.13,now,.164)
    gain.gain.setTargetAtTime(.063+.934*proximity,now,.146)
  }

  private play(clip:Clip, volume:number, rate=1, pan=0, delay=0, release=0) {
    const ctx = this.ctx, buffer = this.clips.get(clip)
    if (!ctx || !buffer || volume<.006) return
    const source = ctx.createBufferSource(), gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = volume
    if (pan) {
      const stereo = ctx.createStereoPanner()
      stereo.pan.value = clamp(pan,-1,1)
      source.connect(stereo).connect(gain)
    } else source.connect(gain)
    gain.connect(this.effects)
    const start=ctx.currentTime+delay
    source.start(start)
    // Keep the initial transient. Taper longer samples into a gap for
    // impact, hit confirmation and action sounds between consecutive shots.
    if(release) {
      gain.gain.setValueAtTime(volume,start+release*.36)
      gain.gain.exponentialRampToValueAtTime(.0001,start+release)
      source.stop(start+release)
    }
  }

  // Short pitch envelopes signal hit confirmation, warnings and equipment feedback.
  private tick(frequency:number, duration:number, volume:number, end=frequency, delay=0) {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    osc.type = frequency < 280 ? 'sine' : 'triangle'
    osc.frequency.value = frequency
    osc.frequency.exponentialRampToValueAtTime(end,t + duration)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(volume,t+.003)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(g).connect(this.effects)
    osc.start(t)
    osc.stop(t+duration)
  }

  private wind(frequency:number, duration:number, volume:number, end=frequency, delay=0) {
    const ctx = this.ctx!
    const t = ctx.currentTime + delay
    const noise = ctx.createBufferSource()
    noise.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.34
    filter.frequency.value = frequency
    filter.frequency.exponentialRampToValueAtTime(end,t+duration)
    const g = ctx.createGain()
    g.gain.setValueAtTime(.0001,t)
    g.gain.linearRampToValueAtTime(volume,t+.006)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    noise.connect(filter).connect(g).connect(this.effects)
    noise.start(t,this.rng.range(0,.33))
    noise.stop(t+duration)
  }

  event(e: BattleEvent, battle: Battle) {
    if (!this.ctx || this.profile.muted) return
    const t = this.ctx.currentTime
    const p = battle.player
    const d = distance(e,p)
    const pan = clamp((e.x - p.x)*.082,-.82,.82)
    const level = clamp(1 - d*.046,.01,1)
    const rate = this.rng.range(.952,1.054)
    switch (e.type) {
      case 'shot':
        if (battle.loadout === 'marksman') {
          this.play('heavy',.755,rate*.956,0,0,.234)
          this.play('carbine',.203,rate*.811,0,.011,.136)
          this.play('bolt',.461,1.086,.119,.145)
          this.tick(186,.133,.347,58)
        } else if (battle.loadout==='shotgun') {
          this.play('heavy',.783,rate*.723,0,0,.383)
          this.play('blast',.346,rate*1.58,0,0,.421)
          this.play('bolt',.527,.73,.114,.252)
          this.tick(158,.169,.442,43)
        } else {
          const smg = battle.loadout === 'smg'
          this.play('carbine',smg ? .499 : .628,rate*(smg?1.32:1))
          this.tick(smg?205:171,.119,smg ? .15 : .235,62)
        }
        break
      case 'covering':
        this.play('carbine',level*.303,rate*1.233,pan)
        break
      case 'rescued':
        this.play('bolt',.54,1.22,pan)
        this.tick(616,.17,.18,918)
        break
      case 'enemyShot':
        if (t - this.lastEnemy > .046 && d < 19) {
          this.play('heavy',level*(e.value>20 ? .722 : .38),rate*(e.value>20 ? .746:1.22),pan,0,e.value>20?.52:.19)
          this.lastEnemy = t
        }
        break
      case 'rear':
        this.play('eject',.483,1.31,pan)
        this.tick(1729,.139,.136,866)
        break
      case 'plate':
        this.tick(1464,.29,.198,1428)
        this.tick(3700,.156,.094,3516)
        this.play('bolt',.465,.761,pan,.07)
        break
      case 'shatter':
        this.play('eject',level*.63,.41,pan)
        this.wind(1312,.277,level*.293,425)
        break
      case 'spark':
        if (e.value && t-this.lastMetal>.054) {
          this.tick(1876*rate,.103,.138,1422)
          this.tick(2814*rate,.151,.089,2465)
          this.wind(3927,.079,.362,1083)
          this.lastMetal=t
        } else if (!e.value && t-this.lastImpact > .066) {
          this.wind(4021,.104,level*.263,1395)
          if (this.rng.next()<.16) this.tick(2094,.148,level*.082,531)
          this.lastImpact = t
        }
        break
      case 'blood':
        if (t-this.lastImpact > .034) {
          this.wind(1530,.073,.32,731)
          this.tick(364,.094,.118,188)
          this.lastImpact = t
        }
        break
      case 'kill':
        this.tick(1169,.154,.172,309)
        this.play('eject',.368,.92,pan)
        break
      case 'frag':
      case 'blast':
        this.play('blast',level*1.35,rate*.843,pan)
        this.play('heavy',level*.91,rate*.54,pan,.021)
        this.wind(951,.539,level*.683,170)
        this.tick(142,.464,level*.568,31)
        break
      case 'reload': this.play('eject',.727,.861); break
      case 'loaded': this.play('bolt',.798,1); break
      case 'throw':
        this.play('eject',.526,1.21)
        this.wind(847,.413,.383,237)
        break
      case 'roll':
        this.wind(385,.358,.62,1374)
        this.play('eject',.146,.482)
        this.tick(115,.182,.241,59,.159)
        break
      case 'hurt':
        this.wind(270,.217,.861,87)
        this.tick(223,.242,.412,56)
        this.play('blast',.285,1.723)
        break
      case 'medkit':
      case 'resupply':
        this.play('bolt',.328,1.44)
        this.tick(903,.167,.14,1733)
        break
      case 'online':
      case 'ready':
        this.tick(1736,.116,.12,1708)
        this.tick(1736,.116,.12,1708,.11)
        this.play('bolt',.33,1.4,0,.14)
        break
      case 'strike':
        this.play('flyby',.995,1.324)
        this.wind(543,.577,.61,1573)
        break
      case 'drone':
        this.tick(1443,.116,.086,447)
        this.play('carbine',.241,1.61,pan)
        break
      case 'waveClear':
        this.play('bolt',.594,.881)
        this.tick(736,.233,.23,1168,.14)
        break
      case 'wave':
        this.play('bolt',.531,1.158)
        break
      case 'cannon':
        this.play('heavy',level*.752,rate*.68,pan)
        this.tick(114,.144,level*.252,44)
        break
      case 'artillery':
      case 'mortar':
        for (let i=0;i<3;i++) this.tick(1411,.115,.192,691,.219*i)
        this.wind(1771,.982,.413,622,.57)
        break
      case 'phase':
        this.play('bolt',.745,.619)
        this.wind(275,.612,.542,76)
        break
      case 'derail':
        this.play('bolt',.67*level,.54,pan,.12)
        this.wind(2112,.246,.436*level,513)
        break
      case 'disabled':
        this.play('blast',.762,.637,pan,.147)
        this.play('eject',.596,.673,pan,.226)
        break
      case 'tank':
        this.play('blast',1.22,.586,pan,.197)
        this.play('blast',.873,.91,pan,.49)
        break
      case 'warning':
        this.tick(1274,.154,.154,1488)
        this.tick(1274,.154,.154,1488,.153)
        break
      case 'captured':
      case 'relay':
      case 'won':
        this.play('bolt',.54,1.118,0,.322)
        this.tick(797,.349,.264,1466,.493)
        break
      case 'lost':
        this.play('blast',.716,.482)
        this.tick(174,.927,.548,27)
        break
    }
  }
}
