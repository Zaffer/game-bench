"""Pixel sprite atlas. Run from project root with Pillow to redraft artwork."""
from PIL import Image,ImageDraw,ImageColor
import random as R, math as M,json
R.seed(415)
r=R.randint
pick=R.choice
atlas=Image.new('RGBA',(2048,2048))
sprites={}
xx=yy=row=0
def begin(w,h):
 global im,d,W,H
 im=Image.new('RGBA',(w,h))
 d=ImageDraw.Draw(im)
 W,H=w,h
def finish(name,x=None,y=None,stroke=None):
 global xx,yy,row
 if xx+W+1>atlas.width: xx=0; yy+=row; row=0
 if stroke:
  tmp=Image.new('RGBA',im.size)
  for i,j in [(1,0),(-1,0),(0,1),(0,-1)]: tmp.paste(col(stroke),(i,j,W+i,H+j),im)
  tmp.alpha_composite(im)
 else:tmp=im
 atlas.paste(tmp,(xx,yy))
 sprites[name]=[xx,yy,W,H,W//2 if x==None else x,H-2 if y==None else y]
 xx+=W+1
 row=max(row,H+1)
def col(c):return '#'+c if type(c)==str else c
def p(c,*a): d.polygon(a,fill=col(c))
def l(c,*a,w=1): d.line(a,fill=col(c),width=w)
def b(c,x,y,u,v): d.rectangle((min(x,u),min(y,v),max(x,u),max(y,v)),fill=col(c))
def e(c,x,y,u,v): d.ellipse((x-u,y-v,x+u,y+v),fill=col(c))
def dot(c,x,y):d.point((x,y),fill=col(c))
def pal(s):return s.split()
ink='101524'
bone='fff2c3'
sun='ffd16a'
steel=pal('273049 45516a 77939f b6d5cd f8ffe4')
gold=pal('532533 994a28 c07831 ffca57 fff1ae')
wood=pal('281c27 482833 784235 a76039 d88447 f6b558')
reds=[pal(q) for q in ['461c30 852336 be2b32 f1482f ff8551','152b4a 225278 2689a8 44cbca aff7e9','412355 663487 9f58cd d782e4 ffc2ea','613128 a45426 e48929 ffc347 fff394']]
for n,C in enumerate(reds):
 for back in range(2):
  for t in range(8):
   begin(48,44)
   step=[0,2,4,2,0,-2,-4,-2][t]
   s=[0,-1,0,1,0,-1,0,1][t]
   for i in [-1,1]:
    k=23+i*4+i*step; y=39-(2 if s*i==1 else 0)
    l(ink,23+i*3,31,k,y,w=5)
    b(ink,k-2,y-2,k+3,y)
    b(wood[2],k-1,y-4,k+1,y-2)
    l(wood[4],k-1,y-4,k+1,y-4)
   # trailing cloth
   off=round(M.sin(t*.785)*2)
   p(C[0],21,20,11,22,7,26+off,2,25+off,7,30+off,14,30,10,33,18,31)
   p(C[2],20,19,12,21,7,25+off,2,25+off,7,28+off,15,27,11,30,21,27)
   l(C[4],17,21,12,21,7,25+off,4,25+off)
   # tunic
   y=20+s
   p(ink,16,y,28,y,31,y+13,24,y+15,15,y+13)
   p(steel[1],18,y,26,y,28,y+12,21,y+12)
   l(gold[3],18,y+11,24,y+12,28,y+11)
   l(wood[2],17,y+8,29,y+8,w=2)
   b(gold[3],24,y+7,26,y+9)
   dot(ink,25,y+8)
   for x in [16,30]:
    b(ink,x-2,y+3,x+2,y+10)
    b(steel[2],x-2,y+3,x+2,y+6)
    l(steel[4],x-2,y+3,x+1,y+3)
    b(wood[2],x-1,y+8,x+1,y+9)
    l(gold[3],x-2,y+7,x+2,y+7)
   if back:
    p(C[1],17,y,28,y,28,y+11,13,y+13)
    p(C[2],17,y,26,y,23,y+10,14,y+12)
    l(C[4],18,y+3,15,y+10)
   # hood
   p(C[0],13,y-1,12,y-7,16,y-14,22,y-17,29,y-15,34,y-9,34,y,27,y+4,17,y+4)
   p(C[2],13,y-2,14,y-9,19,y-15,24,y-16,29,y-14,33,y-8,32,y,23,y+2,18,y+1)
   p(C[3],14,y-8,19,y-15,24,y-16,28,y-14,25,y-14,18,y-9,15,y-4)
   l(C[4],15,y-10,19,y-15,24,y-16,27,y-15)
   if not back:
    p(ink,18,y-2,20,y-7,27,y-11,32,y-9,34,y-5,31,y,25,y+2)
    l(gold[3],18,y-3,20,y-8,27,y-12,31,y-11,33,y-9)
    l(C[4],21,y-10,26,y-13,29,y-13)
    for x in [24,30]:
     b(sun,x,y-6,x+1,y-4)
     dot(bone,x,y-6)
   else:l(C[1],15,y-3,19,y-6,24,y-7)
   p(C[1],14,y-1,25,y+2,32,y,30,y+4,21,y+6,15,y+3)
   l(C[3],15,y-1,23,y+2,32,y)
   l(C[4],16,y-1,21,y+1)
   b(gold[2],19,y+3,21,y+5);dot(bone,20,y+3)
   finish(f'hero{n}{back}{t}',23,40,ink)
begin(60,60)
e('142731',30,30,30,30)
for i in range(110):
 x,y=r(0,60),r(0,60);l(pick(['265064','346577','76ac9c']),x,y,x+2,y-4)
p(ink,1,61,4,47,13,41,8,28,14,14,28,3,40,5,51,14,56,27,49,37,58,49,61,61)
p('902237',6,55,10,47,16,39,10,27,15,15,26,6,38,5,48,13,54,25,47,36,50,49)
p('d9302c',12,30,15,17,27,6,38,6,46,14,32,15,26,21,16,26)
p('ff5936',12,30,15,16,28,5,38,6,29,8,21,18,27,15,17,24)
l('ffbf65',12,23,15,16,27,6,37,6)
p('631d33',14,31,20,28,25,18,39,13,49,16,54,27,47,37,28,44,17,38)
p(ink,21,35,25,24,37,16,48,17,53,25,48,38,34,44)
l('ff9846',19,34,24,22,36,14,47,15,52,21,w=2)
l(bone,22,26,24,22,35,14,43,14)
p('28233a',25,34,29,26,42,23,50,27,47,34,35,40)
for x in (33,45):
 b('e66d2a',x-1,27,x+3,34);b(sun,x,27,x+2,33);b(bone,x,27,x+1,31)
p('84203a',9,39,17,35,35,42,52,36,52,52,39,60,21,59)
p('ed3b2c',7,43,15,34,34,41,51,36,48,41,37,47,24,46,37,50,48,45,35,55,19,51)
l('ff9e50',10,39,15,34,33,41,48,37,w=2)
p(ink,4,59,5,47,14,43,27,50,24,59);p(steel[2],6,53,8,47,15,45,24,50,15,49);l(bone,9,47,15,45,23,49)
for i,c in enumerate([gold[0],sun,gold[2],ink,'49ddcc']):p(c,26,45+i,32-i,51,26,57-i,20+i,51)
finish('face')
for size in [192,512]:im.convert('RGB').resize((size,size),Image.Resampling.NEAREST).save(f'src/{size}.png')
# Woodland canopies
pines=[pal(a) for a in ['0a1924 0d2830 10373b 15504a 24705a 579358 9eb656','0b1625 102035 133448 195163 236a71 388784 7ab098','151527 242039 3b3052 624675 945e88 dc8492 ffb081']]
decid=[pal(a) for a in ['301b2c 552133 872431 be3426 e75b21 ff9427 ffd853','30202b 612634 923821 c65b1b ee8d21 ffc339 fff080','152532 193738 205247 30714e 548c42 8fb545 dbd962','201932 402242 673251 923761 c75770 f49784 ffdb99']]
def bark(x,y,h):
 p(wood[0],x-11,y,x-5,y-7,x-4,y-h,x+4,y-h,x+5,y-9,x+10,y-1,x+4,y-2,x,y+2,x-4,y-2)
 for i in range(9):
  u=x+r(-4,3)
  l(pick(wood[1:3] if u<x else wood[0:2]),u,y-r(2,h//2),u,y-h)
 l(wood[3],x-9,y-1,x-4,y-8,x-3,y-h)
for n in range(15):
 begin(92,148)
 a=pines[n//5];x=46;h=r(96,137);y=140-h
 bark(x,141,67)
 for j in range(8,-1,-1):
  t=y+int(h*j*.092);u=7+j*3+r(0,4)
  for i in [1,-1]:
   for k in range(5):
    v=x+i*int(u*(1-k*.19));z=t+int(u*.7)+r(-3,3)
    p(a[0],x,t-9,v-i*6,z-8,v+i*2,z-3,v-i*2,z-2,v+i*3,z+3,v-i*5,z+1,v-i*4,z+6,x,z-1)
    for m in range(8):
     q=R.random();xx1=int(x+(v-x)*q)+r(-3,3);yy1=int(t-7+(z-t+7)*q)+r(-3,1)
     f=r(1,2)+(1 if i<0 else 0)+(j<3)
     p(a[f],xx1,yy1-6,xx1+i*4,yy1,xx1+i*8,yy1+4,xx1+i*2,yy1+3,xx1+i*3,yy1+6,xx1-i*3,yy1+2)
     if r(0,2)==0:l(a[f+1],xx1,yy1-4,xx1+i*4,yy1)
 finish('fir'+str(n),46,141,ink)
def leaves(x,y,w,h,a,m):
 for i in range(w*4):
  u=r(-w,w);v=int(r(-h,h)*(1-(u/w)**2)**.5)
  f=min(6,max(0,m-round((v/h*.75+u/w*.55))+r(-1,0)))
  X=x+u;Y=y+v
  p(a[f],X-4,Y,X,Y-4,X+4,Y-2,X+6,Y+1,X+1,Y+4,X-3,Y+3)
  for j in range(4):
   U=X+r(-4,4);V=Y+r(-4,2)
   l(a[min(6,f+r(0,2))],U,V,U+r(0,2),V-1)
for n in range(16):
 begin(126,136);a=decid[n//4]
 bark(63,127,80)
 for i in [1,-1]:
  l(wood[0],64,99,65+i*16,84,66+i*28,54,w=5)
  l(wood[2],63,97,64+i*16,83,65+i*28,54)
 for j in range(5):
  for k in range(6-j):
   x=62+(k-(5-j)*.5)*15+r(-6,6);y=77-j*14+r(-6,6)
   leaves(x,y,15,11,a,min(5,2+j+(x<51)))
 for i in range(80):
  x=r(6,119);y=r(60,106);l(a[r(2,6)],x,y,x+1,y-1)
 finish('oak'+str(n),63,127,ink)
for n in range(16):
 begin(48,36);leaves(24,19,16,10,(decid+pines)[[2,4,0,5,3,1,4,2][n//2]],r(2,4))
 finish('bush'+str(n),24,29)
stone=pal('151c2b 293044 3c4956 55616a 778485 9fa190 c7c8a1')
moss=decid[2]
def rock(x,y,w,h):
 p(stone[0],x-w,y,x-w+3,y-h*.65,x-w//3,y-h,x+w//2,y-h+1,x+w,y-3,x+w-4,y+1,x,y+4)
 p(stone[2],x-w+1,y-1,x-w+4,y-h*.65,x-w//3,y-h,x+w//2,y-h+1,x,y+1)
 p(stone[4],x-w+4,y-h*.65,x-w//3,y-h,x+w//2,y-h+1,x+w//3,y-h*.65,x-w//3,y-h*.45)
 l(stone[5],x-w+4,y-h*.65,x-w//3,y-h,x+w//2,y-h+1)
 for i in range(w):
  X=x+r(-w//2,w//2);Y=y-int(h*.76)+r(-2,2)
  l(moss[r(2,5)],X,Y,X+2,Y)
for n in range(8):
 begin(52,48);rock(23,37,r(10,20),r(12,32))
 rock(36,40,10,11);rock(9,40,7,6)
 finish('rock'+str(n),26,39,ink)
def block(x,y,w,h,q=0):
 a=stone
 p(a[1+q],x-w,y-h,x,y-h-w*.46,x+w,y-h,x+w,y,x,y+w*.46,x-w,y)
 p(a[2+q],x-w,y-h,x,y-h+w*.46,x,y+w*.46,x-w,y)
 p(a[4+q],x-w,y-h,x,y-h-w*.46,x+w,y-h,x,y-h+w*.46)
 l(a[5+q],x-w,y-h,x,y-h+w*.46,x+2,y-h+w*.46-1)
 for i in range(w):
  u=r(-w+1,w);v=r(1,h)
  dot(a[r(1,3)+q],x+u,y-int(h-v-(w-abs(u))*.46))
def pillar(x,y,h):
 block(x,y,18,6);block(x,y-6,15,5,1)
 for i in range(h):
  block(x,y-11-i*10,12,10,i%2)
 y-=h*10+11;block(x,y,16,6,1);block(x,y-6,18,5)
 for i in range(36):
  u,v=x+r(-14,4),y-r(6,13)
  b(moss[r(2,5)],u,v,u+2,v+r(1,6))
for n in range(4):
 begin(58,110)
 pillar(29,99,2+n*2)
 finish('pillar'+str(n),29,99,ink)
def beam(x,y,u,v,w=5):
 l(wood[0],x,y,u,v,w=w+2);l(wood[2],x,y,u,v,w=w);l(wood[4],x-1,y-1,u-1,v-1)
def lamp(x,y):
 b(ink,x-5,y-4,x+5,y+6);b(gold[2],x-4,y-5,x+4,y+5)
 b('ff8422',x-3,y-3,x+3,y+3);b('ffcd42',x-2,y-3,x+2,y+3);b('fff8ab',x-1,y-2,x+1,y+2)
 p(ink,x-6,y-5,x,y-10,x+6,y-5);l(sun,x-4,y-6,x,y-9);b(wood[0],x-5,y+5,x+5,y+6)
begin(50,72)
beam(12,67,12,7,6);beam(12,32,31,13,3);beam(5,10,42,10,4);l(ink,35,12,35,23);lamp(35,29)
for i in [16,19,58,61]:l(gold[3],9,i,15,i)
finish('lamp',12,67,ink)
begin(54,58);beam(27,53,27,6)
for i in range(2):
 y=9+i*14
 p(wood[0],3,y,42,y,51,y+5,42,y+12,3,y+12)
 p(wood[3],4,y+1,42,y+1,49,y+5,42,y+10,4,y+10)
 l(wood[5],4,y+1,42,y+1,47,y+4)
 for k in range(9):
  u=r(6,36);v=r(3,9);l(wood[2],u,y+v,u+4,y+v)
 l(bone,31,y+3,37,y+6,31,y+8,w=2)
 dot(ink,26,y+6)
 if not i:im=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT);d=ImageDraw.Draw(im)
finish('sign',27,53,ink)
for n in range(3):
 begin(56,38)
 for x,y in [(27,14),(15,21),(38,21)][:n+1]:
  b(ink,x-10,y-9,x+10,y+8)
  for i in range(5):
   b(wood[r(1,3)],x-9+4*i,y-8,x-6+4*i,y+7)
  beam(x-9,y-8,x+9,y+7,2)
  for j in [-8,7]:beam(x-9,y+j,x+9,y+j,2)
 finish('crate'+str(n),28,28,ink)
begin(52,40)
for j in range(12):
 x=round(26+18*M.cos(j*.524));y=round(24+8*M.sin(j*.524));rock(x,y,5,r(5,8))
for i in [-1,1]:beam(26+13*i,26,26-i*9,17)
finish('fire',26,24)
for n in range(6):
 begin(36,40)
 for x in [10,25,18]:
  y=r(3,14) if x==18 else r(13,20);u=x+r(-4,4)
  for j,c in enumerate(['e53e13','ff7e13','ffca29','fff5aa']):
   h=y+j*5; p(c,x-7+j,32,u-3+j,h+6,u+3,h,u+2,h+7,x+7-j,32)
   e(c,x,31,7-j,4)
 finish('flame'+str(n),18,34)
# Isometric lodge. Two walls facing SE and SW, deep roof with individual slate courses.
def cottage(red):
 begin(210,212)
 x,y=104,199
 def pt(u,v,z):return (int(x+u-v),int(y-.47*(u+v)-z))
 def face(c,*pts):p(c,*sum([pt(*a) for a in pts],()))
 def bar(a,t,w=4):beam(*pt(*a),*pt(*t),w)
 for side in range(2):
  def f(u,z):return (u,0,z) if side else (0,u,z)
  face(wood[0],f(0,0),f(82,0),f(82,64),f(0,64))
  for j in range(10):
   for i in range(4):
    a=i*20;z=j*6
    face(wood[pick([1,2,2] if side else [2,3,3])],f(a,z),f(a+20,z),f(a+20,z+5),f(a,z+5))
  for i in range(8):
   for j in range(2):
    a=i*10;z=j*6
    face(stone[r(1,3)+1-side],f(a,z),f(a+9,z),f(a+9,z+5),f(a,z+5))
  for i in [0,39,80]:bar(f(i,1),f(i,64))
  for z in [13,55,62]:bar(f(0,z),f(80,z))
  for i in [20,60]:
   if not side and i==20:
    for j in range(6):bar(f(8+j*4,4),f(8+j*4,40),3)
    for j in [7,31]:bar(f(j,0),f(j,43))
    bar(f(7,42),f(31,42));lamp(*pt(*f(3,32)))
    e(sun,*pt(*f(27,20)),1,1)
   else:
    for j in range(2):
     for k in range(2):
      a=i-9+j*10;z=23+k*12
      face(ink,f(a-2,z-2),f(a+10,z-2),f(a+10,z+11),f(a-2,z+11))
      face('ff9225',f(a,z),f(a+8,z),f(a+8,z+9),f(a,z+9))
      face('ffdb52',f(a+1,z),f(a+6,z),f(a+6,z+7),f(a+1,z+7))
    bar(f(i-13,20),f(i+13,20),3)
 face(wood[1],(0,0,62),(81,0,62),(40,0,120))
 for j in range(14):bar((j*6,0,63),(j*6,0,117-abs(39-6*j)*1.35),4)
 for j in [70,78]:bar((16,0,j),(64,0,j))
 for j in [0,80]:bar((j,0,60),(40,0,118),6)
 cx,cy=pt(40,0,89);e(ink,cx,cy,10,10);e(sun,cx,cy,7,7);b(wood[1],cx-1,cy-8,cx+1,cy+8);b(wood[1],cx-8,cy-1,cx+8,cy+1)
 a=pal('131929 1d2438 28354c 384e66 506e83 73949f') if not red else pal('2a192e 482437 782a39 aa3930 ce5637 f38249')
 for s in [1,-1]:
  def roof(u,v):return (40+s*u,v,121-u*1.35)
  face(a[0],roof(0,-11),roof(51,-11),roof(51,92),roof(0,92))
  for i in range(9,-1,-1):
   for j in range(11):
    u=i*5;v=-10+j*9+(i%2)*3
    c=r(1,2)+(s<0)
    face(a[c],roof(u,v),roof(u,v+8),roof(u+6,v+8),roof(u+6,v))
    l(a[c+1],*pt(*roof(u+5,v)),*pt(*roof(u+5,v+7)))
    if r(0,5)==0:l(a[c+2],*pt(*roof(u+4,v)),*pt(*roof(u+4,v+3)))
  bar(roof(0,-11),roof(53,-11),6)
  bar(roof(52,-11),roof(52,94),5)
 bar((40,-14,122),(40,96,122),7)
 pillar(94,67,3)
 for u,v in [(24,161),(45,174),(184,153)]:
  leaves(u,v,12,7,moss,3)
 finish('house'+str(red),104,168,ink)
cottage(0);cottage(1)
for n in range(4):
 begin(110,162)
 for j in range(2):pillar(22+j*66,145,9)
 for j in range(8):
  a=j*M.pi/8;t=(j+1)*M.pi/8
  def arc(t,q):return 55+M.cos(t)*q,44-M.sin(t)*q*.85
  p(stone[1],*arc(a,27),*arc(t,27),*arc(t,48),*arc(a,48))
  p(stone[r(2,4)],*arc(a+.02,30),*arc(t,30),*arc(t,47),*arc(a+.02,47))
  l(stone[6],*arc(a,46),*arc(t,46))
 C=reds[n]
 beam(18,49,92,49,4)
 p(C[0],34,48,76,48,69,86,54,99,36,85)
 p(C[2],36,49,72,49,67,84,54,95,38,82)
 l(sun,38,49,40,81,54,92,65,82,70,49)
 l(bone,54,57,61,68,54,79,47,68,54,57,w=2)
 b(bone,53,64,55,72)
 for x in [19,87]:lamp(x,65)
 finish('gate'+str(n),55,145,ink)
for n in range(5):
 begin(88,134)
 block(44,112,40,9);block(44,103,35,8,1);block(44,95,27,8)
 for x in [20,67]:beam(x,93,x,21,7)
 beam(9,22,80,22,7)
 a=reds[n%4] if n<4 else gold
 p(a[0],18,20,43,4,71,20,82,23,44,29,6,23)
 l(a[3],6,22,20,18,43,4,69,18,81,22,w=2)
 l(gold[2],44,26,44,79,w=5)
 for i in range(5):
  w=21-3*i;y=72-2*i
  p(gold[i],44-w,y,44-w+6,y-9,44-w+8,y-28,40,35,48,35,44+w-8,y-28,44+w-5,y-8,44+w,y)
 e(gold[0],44,72,21,4);l(sun,24,70,64,70,w=2);e(sun,44,76,4,4)
 l(ink,44,43,49,52,44,61,39,52,44,43,w=2)
 e('a3ffff' if n==4 else 'eb642d',44,52,2,4)
 finish('bell'+str(n),44,111,ink)
from pathlib import Path
def draw_sheet(name):
 path=Path(__file__).with_name(name)
 exec(compile(path.read_text(),str(path),'exec'),globals())
# ATLAS
draw_sheet('bosses')
draw_sheet('posts')
draw_sheet('more')
draw_sheet('fixtures')
draw_sheet('fox')
draw_sheet('people')
assert yy+row<=2048
atlas.crop((0,0,2048,yy+row)).save('src/atlas.png')
open('src/atlas.js','w').write('export const sprites='+json.dumps(sprites,separators=(',',':')))
