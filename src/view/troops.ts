import type { Ranger } from '../game/patrol'
import { carriedWeapon } from './arsenal'
import { Group, Mesh, MeshLambertNodeMaterial } from 'three/webgpu'
import { interleavedGradientNoise, materialOpacity, screenCoordinate } from 'three/tsl'
import type { Enemy, Soldier } from '../game/battle'
import { ROLL_TIME } from '../game/equipment'
import type { Loadout } from '../game/equipment'
import type { Level, Role } from '../game/level'
import { clamp, deltaAngle, hitBox, TAU } from '../game/math'
import { Kit } from './geometry'
import type { Outfit } from '../progress'
import { wardrobe, insignia } from './uniforms'
import type { Uniform } from './uniforms'

const steel = 0x35404a
const edge = 0x65727a
const ink = 0x151924
const light = 0xffe19a
type Team = Role | 'player' | 'ranger'
const uniforms: Record<Team, Uniform> = {
  ranger: { jacket:0x417368, pants:0x355053, vest:0x263d46, helmet:0x268e9a, strap:0x749781, id:0x67ffdf },
  player: wardrobe.dune,
  rifle: { jacket: 0x434352, pants: 0x343344, vest: 0x292533, helmet: 0xb72c29, strap: 0x876c67, id: 0xff3327 },
  heavy: { jacket: 0x443846, pants: 0x323043, vest: 0x171b2b, helmet: 0x44414b, strap: 0x776763, id: 0xf42f22 },
  rusher: { jacket: 0xc4432e, pants: 0x372937, vest: 0x443039, helmet: 0x36303a, strap: 0x78514c, id: 0xff4833 },
  sniper: { jacket: 0x59455e, pants: 0x473a49, vest: 0x292639, helmet: 0x6e4155, strap: 0x895765, id: 0xff3150 },
}

function helmet(k: Kit, team: Team, u: Uniform, outfit:Outfit) {
  k.drum(0, 1.65, .17, .29, .49, ink, 8, 1.06)
  // Mask, side comms and a continuous tinted visor
  k.box(0, 1.61, .41, .42, .27, .21, 0x26252c, .06, 1.06)
  k.box(0, 1.75, .404, .61, .22, .29, ink, .09)
  k.box(0, 1.75, .435, .565, .14, .28, u.id, .09)
  k.box(-.067, 1.79, .577, .24, .045, .015, team === 'player' ? light : 0xffb285)
  for (const s of [-1, 1]) {
    k.box(.318 * s, 1.72, .13, .153, .32, .29, steel, .042)
    k.box(.39 * s, 1.71, .13, .04, .21, .22, ink)
  }
  if (team === 'rusher') {
    k.lathe(0, 1.85, .12, ink, [[-.04,.34,.85],[.15,.28,1],[.21,.12,1]], 9)
    k.drum(0, 1.91, .13, .36, .115, u.id)
    return
  }
  if(team==='player' && outfit!=='dune' && outfit!=='night') return
  k.lathe(0, 1.9, .135, u.helmet, [
    [-.08, .39, .57], [.055, .405, .87], [.196, .336, 1], [.249, .2, 1],
  ], 10, 1.15)
  const sand=team==='player' && outfit==='dune'
  k.drum(0, 1.896, .133, .427, .085, sand ? 0x574c3a : ink, 10)
  k.box(0, 1.884, .46, .51, .086, .34, u.helmet, .06)
  k.box(0, 2.031, .5, .189, .212, .117, steel, .027)
  k.box(0, 2.104, .523, .12, .075, .1, ink)
  for (const s of [-1, 1]) {
    k.box(.32 * s, 2.015, .11, .11, .08, .32, sand ? 0x77654b : ink, .03)
    k.box(.18 * s, 2.12, .09, .095, .048, .28, sand ? 0xae8f64 : outfit==='night'?u.strap:u.id, .015)
  }
  if (team === 'player') {
    k.box(0, 2.148, -.075, .2, .04, .183, 0x3b3d3a, .028)
    k.box(0, 2.172, -.075, .1, .017, .14, sand?0xffd693:u.id)
    k.beam([.36,1.67,.21], [.26,1.604,.52], .036, .036, ink)
    k.box(.24, 1.604, .53, .105, .07, .065, ink)
  } else k.box(0, 2.148, .11, .14, .045, .43, u.id)
}

function body(team: Team, u:Uniform, outfit:Outfit) {
  const k = new Kit()
  const heavy = team === 'heavy'
  k.box(0, 1.035, 0, .73, .78, .54, u.jacket, .125, 1.12)
  k.box(0, 1.147, .005, .845, .6, .66, u.vest, .106, .93)
  k.box(0, .844, 0, .851, .137, .69, ink, .08)
  for (const s of [-1, 1]) {
    k.box(s * .255, 1.202, 0, .117, .55, .72, u.strap, .025)
    k.box(s * .173, 1.038, .341, .266, .289, .162, u.strap, .03)
    k.box(s * .173, 1.125, .401, .28, .112, .086, u.vest, .023)
    k.box(s * .438, .846, -.085, .178, .25, .293, u.strap, .026)
    k.box(s * .462, .883, -.085, .18, .085, .307, u.vest, .022)
    // Padded shoulder and sleeve
    k.beam([.398*s,1.37,.04], [.565*s,1.087,.35], .318, .337, u.jacket, 7)
    k.box(s * .49, 1.385, .14, .34, .322, .42, heavy ? u.id : u.jacket, .067, .9)
    k.box(s * .531, 1.495, .12, .19, .136, .251, u.vest, .024)
    k.box(s * .535, 1.566, .115, .118, .015, .173, u.id)
  }
  k.box(0, 1.246, -.398, .691, .673, .336, u.vest, .064)
  k.box(0, 1.266, -.563, .533, .427, .141, u.jacket, .038)
  k.box(0, 1.38, -.611, .547, .134, .089, u.strap)
  k.beam([-.31,1.526,-.418], [-.35,1.961,-.47], .031, .031, ink)
  if (heavy) {
    for (const s of [-1,1]) k.drum(.217 * s, 1.324, -.532, .18, .773, u.id)
  }
  k.beam([-.55,1.08,.34], [-.231,1.235,.648], .25, .25, u.jacket, 7)
  k.beam([.55,1.08,.33], [.088,1.228,.936], .248, .248, u.jacket, 7)
  k.box(-.206, 1.241, .668, .211, .22, .234, ink, .045)
  k.box(.088, 1.274, .958, .199, .212, .212, ink, .05)
  k.lathe(0, 1.535, .03, u.id, [[-.098,.366,.55],[.005,.47,.98],[.117,.363,1]], 9, 1.055)
  helmet(k, team, u, outfit)
  if(team==='player') insignia(k,outfit)
  return k.build()
}

function leg(u: Uniform, jointed:boolean) {
  const k = new Kit()
  k.box(0, -.247, 0, .335, .54, .35, u.pants, .052, 1.08)
  k.box(0, -.343, .05, .371, .14, .35, u.vest, .033)
  k.box(0, -.462, .151, .281, .24, .131, u.strap, .037)
  if(jointed) return k.build()
  shin(k,u)
  return k.build()
}

function shin(k:Kit,u:Uniform) {
  k.box(0, -.618, -.044, .29, .325, .323, u.pants, .038)
  k.box(0, -.756, .036, .325, .24, .507, ink, .052, .91)
}

export function gun(kind: Loadout | 'heavy') {
  const k = new Kit()
  const marksman = kind === 'marksman', smg = kind === 'smg', shotgun = kind === 'shotgun'
  const length = marksman ? 1.77 : smg ? 1.21 : 1.5
  k.box(0, 0, .178, .142, .192, .36, ink, .019)
  k.box(0, .02, .585, .191, .208, .567, steel, .021)
  k.box(0, -.136, .65, .125, .35, .163, ink)
  k.box(0, .006, .977, .171, .17, smg ? .284 : .485, shotgun ? 0xae6b32 : ink, .015)
  k.box(0, .124, .708, .127, .04, .75, edge)
  k.box(0, .149, .666, .097, .024, .65, ink)
  k.beam([0,0,.93], [0,0,length], shotgun ? .145 : .095, .095, edge, 8)
  k.beam([0,0,length - .16], [0,0,length + .02], .135, .135, ink, 8)
  if (marksman) {
    k.beam([0,.22,.319], [0,.22,.946], .181, .181, ink, 8)
    k.beam([0,.22,.944], [0,.22,.95], .134, .134, 0x8cdaff, 8)
  } else k.box(0, .194, .599, .129, .132, .118, ink)
  if (kind === 'heavy') {
    k.box(0, -.069, .711, .46, .41, .34, 0x42353a, .056)
    k.box(0, .029, 1.164, .27, .21, .5, steel, .038)
  }
  return k.build()
}

function pieces(team: Team, kind: Loadout, outfit:Outfit='dune') {
  const u=team==='player'?wardrobe[outfit]:uniforms[team]
  return {
    torso:body(team,u,outfit), leg:leg(u,team==='ranger'), accent:u.id,
    gun:team==='player'?carriedWeapon(kind):gun(team==='heavy'?'heavy':kind),
  }
}

// Only the model parts are immutable. Per-soldier transforms and the material
// (hit flash) belong to a single rig. The four infantry sets live for the
// session so waves never need to upload a new copy for each reinforcement.
const shared=new Map<Role,ReturnType<typeof pieces>>()

export function ranger() {
  return assemble('ranger',pieces('ranger','carbine'))
}

export function operator(kind:Loadout,outfit:Outfit='dune') {
  return assemble('player',pieces('player',kind,outfit))
}

export function infantry(role:Role) {
  let parts=shared.get(role)
  if(!parts) {
    parts=pieces(role,role==='sniper'?'marksman':role==='rusher'?'smg':'carbine')
    shared.set(role,parts)
  }
  const unit=assemble(role,parts)
  let slide:number|undefined
  return {
    ...unit,
    fall(e:Enemy,time:number,level:Level) {
      const impact=e.impact
      if(!impact || time-impact.time>.68) return false
      // Keep recoil out of the simulation. The actor is already retired, so
      // no collision or AI queries can target a fallen soldier.
      const {yaw,force}=impact
      const dx=Math.sin(yaw), dz=Math.cos(yaw)
      if(slide===undefined) {
        slide=force
        for(const c of level.cover) {
          if(c.hp<=0) continue
          const t=hitBox(e,dx*force,dz*force,c,e.radius)
          slide=Math.min(slide,t*force)
        }
      }
      const age=time-impact.time
      const offset=slide*(1-Math.pow(1-clamp(age/.41,0,1),3))
      unit.root.position.set(e.x+dx*offset,0,e.z+dz*offset)
      unit.topple(e,yaw,force,age)
      return true
    },
    reset() {
      slide=undefined
      unit.stand()
    },
    retire() {
      unit.root.removeFromParent()
      unit.material.dispose()
    },
  }
}

const coverage=interleavedGradientNoise(screenCoordinate).lessThan(materialOpacity)

function assemble(team: Team, parts:ReturnType<typeof pieces>) {
  const mat = new MeshLambertNodeMaterial({ vertexColors: true })
  if(team!=='player' && team!=='ranger') mat.maskNode=coverage
  const root = new Group()
  const rig = new Group()
  const torso = new Mesh(parts.torso, mat)
  const weapon = new Mesh(parts.gun, mat)
  const legs = new Group()
  const left = new Mesh(parts.leg, mat), right = new Mesh(parts.leg, mat)
  left.position.set(.209, .854, 0)
  right.position.set(-.209, .854, 0)
  legs.add(left, right)
  let kneel:((progress:number)=>void)|undefined
  if(team==='ranger'){
    const k=new Kit()
    k.transform([0,.401,0],[0,0,0],()=>shin(k,uniforms.ranger))
    const geometry=k.build()
    const forward=new Mesh(geometry,mat),rear=new Mesh(geometry,mat)
    forward.position.y=rear.position.y=-.401
    left.add(forward)
    right.add(rear)
    kneel=down=>{
      legs.position.y=-.323*down
      left.rotation.x-=1.397*down
      forward.rotation.x=1.397*down
      right.rotation.x-=.432*down
      rear.rotation.x=1.948*down
    }
  }
  weapon.position.set(-.165, 1.345, .252)
  weapon.rotation.y = .098
  torso.add(weapon)
  let scarf:Mesh|undefined
  if(team==='player') {
    const fabric = new Kit()
    fabric.box(0, 0, -.211, .233, .062, .451, parts.accent, .026)
    fabric.transform([0,0,-.409],[-.298,.045,0],()=>{
      fabric.box(0,0,-.146,.235,.061,.313,parts.accent)
      fabric.transform([0,0,-.291],[-.315,.121,.11],()=>{
        fabric.box(.056,0,-.113,.117,.059,.241,parts.accent)
        fabric.box(-.058,0,-.161,.117,.059,.332,parts.accent)
      })
    })
    scarf = new Mesh(fabric.build(), mat)
    scarf.position.set(.218, 1.555, -.335)
    torso.add(scarf)
  }
  rig.add(torso, legs)
  root.add(rig)
  root.traverse(child=>{
    if(child instanceof Mesh) child.castShadow=child.receiveShadow=true
  })
  root.scale.setScalar(team === 'heavy' ? 1.241 : team === 'player' ? 1.04 : .935)
  return {
    root, material:mat,
    inspect(time:number) {
      torso.position.y=.012*Math.sin(time*3.16)
      torso.rotation.y=-.07+.022*Math.sin(time*1.56)
      legs.rotation.y=.247
      left.rotation.x=.121
      right.rotation.x=-.137
      if(scarf) {
        scarf.rotation.x=-.858+.056*Math.sin(time*3.612)
        scarf.rotation.z=.202
        scarf.rotation.y=-.256+.071*Math.cos(time*3.28)
      }
    },
    stand() {
      mat.color.setScalar(1)
      mat.opacity=1
      torso.position.set(0,0,0)
      weapon.rotation.set(0,.098,0,'XYZ')
      root.visible=true
    },
    topple(e:Enemy,yaw:number,force:number,age:number) {
      // Rotate about the hips, with a short ballistic lift and a smaller
      // rebound on landing. Dither the model out as a whole at rest.
      const t=clamp(age/.29,0,1)
      mat.opacity=1-clamp((age-.41)/.27,0,1)
      const bounce=Math.sin(Math.PI*clamp((age-.29)/.117,0,1))
      const pitch=1.535*t*(1.3-.3*t)-.113*bounce
      const retreat=-.854*Math.sin(pitch)
      const lift=.51*Math.sin(pitch)+force*.847*t*(1-t)+.044*bounce
      rig.rotation.set(pitch,yaw,0,'YXZ')
      rig.position.set(retreat*Math.sin(yaw),lift,retreat*Math.cos(yaw))
      const dir=deltaAngle(yaw,e.yaw)
      const side=dir<0?-1:1
      torso.rotation.y=side*Math.max(Math.abs(dir),1.52*t)
      torso.position.set(0,0,0)
      weapon.rotation.set(-.37*Math.sin(t*Math.PI),.098+t*(side*1.39-torso.rotation.y),0,'YXZ')
      legs.rotation.y=Math.PI
      left.rotation.x=.26*t+.39*Math.sin(t*Math.PI)
      right.rotation.x=.39*t-.45*Math.sin(t*Math.PI)
      mat.emissive.setRGB(1,.51,.26).multiplyScalar(clamp(.91-age*9.9,0,1))
      mat.color.setScalar(1-.68*t)
    },
    sync(a: Soldier | Enemy | Ranger, time: number) {
      const speed = Math.hypot(a.velocity.x, a.velocity.z)
      const moving = clamp(speed * .34, 0, 1)
      const cycle = Math.sin(a.stride) * moving
      const roll = 'rolling' in a && a.rolling ? 1 - a.rolling / ROLL_TIME : 0
      root.position.set(a.x, 0, a.z)
      torso.rotation.y = a.yaw
      torso.position.y = .045 * Math.abs(cycle) + .016 * Math.sin(time * 4 + a.x)
      if('impact' in a && a.impact) {
        const jolt=a.flash*1.39*a.impact.force
        torso.position.x=jolt*Math.sin(a.impact.yaw)
        torso.position.z=jolt*Math.cos(a.impact.yaw)
      }
      if (moving > .1) legs.rotation.y = Math.atan2(a.velocity.x, a.velocity.z)
      else legs.rotation.y = a.yaw
      left.rotation.x = -.59 * cycle
      right.rotation.x = .59 * cycle
      const reload = 'reload' in a && a.reload ? 1 : 0
      weapon.position.z = .252 - a.recoil * 1.13
      weapon.rotation.x = -a.recoil * .81 - reload * .91
      if (scarf) {
        scarf.rotation.x = -.52 + .31 * moving + .105 * Math.cos(time * 10)
        scarf.rotation.y = -.175 + .176 * Math.sin(time * 7.6)
      }
      if (roll && 'rollYaw' in a) {
        rig.rotation.set(roll * TAU, a.rollYaw, 0, 'YXZ')
        torso.rotation.y = legs.rotation.y = 0
        const phase = Math.sin(roll * Math.PI)
        const h = 1 - .54 * phase
        rig.scale.y = h
        const offset = 1 - Math.cos(roll * TAU)
        rig.position.set(-Math.sin(a.rollYaw) * Math.sin(roll * TAU) * h,
          h * offset + .22 * phase, -Math.cos(a.rollYaw) * Math.sin(roll * TAU) * h)
      } else {
        rig.rotation.set(0, 0, 0)
        rig.position.set(0, 0, 0)
        rig.scale.y = 1
      }
      if('progress' in a) {
        // Wait on one knee with the rifle lowered, then stand to cover the team.
        const down=clamp((1-a.progress)*7,0,1)
        torso.position.y-=.323*down
        torso.rotation.z=.19*down
        weapon.rotation.x+=.318*down
        kneel?.(down)
      } else mat.emissive.setRGB(a.flash * 8, a.flash * 4, a.flash * 2.7)
    },
  }
}
