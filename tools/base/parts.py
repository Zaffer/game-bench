"""Separate animated / instanced props (own origin = pivot)."""
from props import *
P={}
def new(n): P[n]=M(); return P[n]
def parts():
    m=new('chart_holo_base')  # floats/spins above the chart table, origin at table glass centre
    for r,z,w in((1.12,.03,.012),(.86,.1,.01),(.6,.17,.01)):m.tube([(r*cos(a),r*sin(a),z) for a in np.arange(40)*PI/20],w,'e_cyan',4,closed=True)
    for i in range(24):
        a=i*PI/12;m.box(1.02*cos(a),1.02*sin(a),.03,.1 if i%6 else .2,.012,.012,'e_cyan',0,rz=a)
    m.ell(0,0,.42,.11,.11,.11,'e_core',12,8)
    for r,a,q,c in((.38,.6,.05,'e_amber'),(.6,2.3,.07,'e_pink'),(.86,4.4,.045,'e_green'),(.86,1.2,.03,'e_cyan'),(1.12,3.3,.05,'e_amber')):m.ell(r*cos(a),r*sin(a),.42 if r<.5 else .3,q,q,q,c,8,6);m.tube([(r*cos(a),r*sin(a),.03),(r*cos(a),r*sin(a),.3)],.005,'e_cyan',3)
    for i in range(16):a=U(0,6.28);r=U(.3,1.05);m.box(r*cos(a),r*sin(a),U(.12,.5),.035,.035,.035,'e_cyan',0,rz=a,ry=.6)
    m=new('furnace_door') # hinge at origin (vertical z axis), leaf spans +X 1.9, front faces -Y
    a=[(0,0),(1.9,0),(1.9,.55)]+[(.95+.95*cos(t),.55+.6*sin(t)) for t in np.linspace(.2,PI-.2,9)]+[(0,.55)]
    with m.at(0,0,0,rx=PI/2):m.poly(a,.12,'iron',0,.03);m.poly([(.95+(x-.95)*.82,.5+(y-.5)*.8) for x,y in a],.16,'rustd',0,.02)
    for z in(.18,.62):m.box(.75,-.17,z,1.5,.04,.09,'steeld',.012);[m.ell(.15+i*.4,-.2,z+.045,.03,.02,.03,'brass',6,4) for i in range(4)];m.cyl(0,-.06,z-.05,.06,.2,'steel',8)
    for i in range(3):m.box(.7+i*.25,-.165,.85,.12,.02,.05,'e_fire',0)
    m.tube([(1.6,-.16,.35),(1.6,-.3,.35),(1.6,-.3,.75),(1.6,-.16,.75)],.03,'brass',6)
    m=new('press_head') # moves along z, origin at underside of the die
    m.box(0,0,0,.62,.5,.14,'steel',.03);m.box(0,0,.14,.9,.6,.2,'teald',.04);m.cyl(0,0,.34,.13,.3,'steel',12);m.box(0,-.305,.17,.7,.02,.12,'mustard',0);[m.box(-.26+i*.175,-.317,.17,.07,.01,.12,'dark',0,ry=.0) for i in range(4)]
    m=new('winch_drum') # rotates about X
    m.cylx(0,0,0,.24,1.15,'brassd',16)
    for i in range(12):
        with m.at(-.46+i*.077,0,0,ry=PI/2):m.lathe(0,0,0,[(.25,0),(.3,.036),(.25,.072)],'steel' if i%2 else 'creamd',14,split=100)
    for s in(-1,1):
        m.cylx(s*.55,0,0,.44,.07,'rust',20);m.cylx(s*.6,0,0,.12,.08,'brass',10)
        for i in range(5):a=i*2*PI/5;m.cylx(s*.59,.28*cos(a),.28*sin(a),.06,.03,'dark',7)
    m=new('hob_lid');m.lathe(0,0,0,[(.24,0),(.25,.02),(.2,.06),(.08,.09),(0,.095)],'copper',16,split=50);m.cyl(0,0,.09,.02,.03,'brass',6,0);m.ell(0,0,.14,.04,.04,.03,'red',8,5)
    m=new('fan') # rotates about Y, faces -Y
    m.cylx(0,0,0,.1,.12,'brass',10,'y')
    for i in range(5):
        a=i*2*PI/5
        with m.at(0,0,0,0,0,a):m.grid(lambda u,v:((u-.5)*(.2+.14*v),-.02+(u-.5)*.14,.08+v*.38),2,3,'teall',two=True)
    m.tube([(.5*cos(a),0,.5*sin(a)) for a in np.arange(24)*PI/12],.03,'steeld',6,closed=True)
    m=new('lamp_hang') # swings from origin
    m.tube([(0,0,0),(0,0,-.35)],.012,'black',4);m.lathe(0,0,-.62,[(.34,0),(.34,.02),(.2,.17),(.07,.24),(.06,.29),(0,.29)],'teal',18,split=50);m.lathe(0,0,-.635,[(.33,0),(.375,.02),(.34,.05)],'e_warm',18,emis=200);m.ell(0,0,-.34,.06,.06,.04,'brass',8,5);m.ell(0,0,-.58,.1,.1,.1,'e_bulb',10,6)
    m=new('billet');m.box(0,0,-.055,.4,.12,.11,'e_fire',.025);m.box(0,0,-.03,.41,.085,.06,'e_core',.02)
    m=new('crate_small')
    with m.at():crate(m,.5,.42,.36,'wood','iron','cream')
    m=new('mug');mug(m,'red')
    m=new('plate_food')
    m.lathe(0,0,0,[(.09,0),(.19,.03),(.18,.035),(.09,.012),(0,.012)],'cream',16,split=60);m.ell(.04,.03,.03,.08,.07,.045,'orange',9,5);m.ell(-.06,.03,.03,.06,.05,.03,'greenl',8,4);m.ell(0,-.07,.03,.09,.035,.03,'wood',8,4);m.ell(.05,.03,.075,.03,.03,.012,'yellow',6,3)
    m=new('recorder_niche_lamp');m.cyl(0,0,0,.045,.025,'brass',8,0);m.ell(0,0,.075,.042,.042,.06,'e_amber',8,6);m.lathe(0,0,.12,[(.035,0),(.02,.03),(0,.035)],'brass',7)
    return P
