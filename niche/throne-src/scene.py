import os; HERE=os.path.dirname(os.path.abspath(__file__))+'/'
import bpy, math, sys, time, random, numpy as np
from mathutils import Vector, Matrix, Euler, noise
A=dict(a.split('=') for a in sys.argv[1:] if '=' in a)
W,H=map(int,A.get('size','480x600').split('x')); SPP=int(A.get('spp','24')); PASS=A.get('pass','storm').split(','); OUT=A.get('out','prev')
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
rng=random.Random(7)
# ---------- materials ----------
def mat(name,base,rough=.4,metal=0,coat=0,sub=0,emit=None,es=0,spec=.5,sheen=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    def S(k,v):
        if k in b.inputs: b.inputs[k].default_value=v
    S('Base Color',(*base,1)); S('Roughness',rough); S('Metallic',metal); S('Coat Weight',coat); S('Coat Roughness',.06); S('Subsurface Weight',sub); S('Subsurface Radius',(.12,.08,.05)); S('Specular IOR Level',spec); S('Sheen Weight',sheen)
    if emit: S('Emission Color',(*emit,1)); S('Emission Strength',es)
    return m
def nodes(m): return m.node_tree.nodes,m.node_tree.links,m.node_tree.nodes['Principled BSDF']
porcelain=mat('porcelain',(.90,.885,.85),.16,0,1,.12)
gold=mat('gold',(.93,.58,.16),.2,1)
n,l,b=nodes(gold); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=6; t.inputs['Detail'].default_value=6; r=n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value=.12; r.inputs['To Max'].default_value=.34; l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Roughness'])
bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.05; t2=n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=38; l.new(t2.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
goldp=mat('goldp',(.98,.66,.22),.09,1)
enamel=mat('enamel',(.045,.022,.006),.22,0,.6)
marble=mat('marble',(.86,.85,.84),.22,0,.35,.05)
n,l,b=nodes(marble); tc=n.new('ShaderNodeTexCoord'); w=n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value=.9; w.inputs['Detail'].default_value=9; w.inputs['Distortion'].default_value=2.2; l.new(tc.outputs['Object'],w.inputs['Vector'])
cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.455; e[0].color=(.90,.89,.875,1); e[1].position=.545; e[1].color=(.90,.89,.875,1); x=e.new(.5); x.color=(.52,.47,.40,1); x=e.new(.487); x.color=(.82,.80,.77,1); x=e.new(.513); x.color=(.82,.80,.77,1)
l.new(w.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color'])
fur=mat('fur',(.92,.91,.89),.85,0,0,.2,sheen=.6); furb=mat('furb',(.02,.016,.012),.7)
gem=mat('gem',(.98,.95,.86),.04,0,1,.0,emit=(1,.82,.45),es=0)
# robe: white velvet, gold hem with a woven band of plus signs and dots
robe=mat('robe',(.87,.86,.845),.62,0,0,.06,sheen=.55); n,l,b=nodes(robe)
uvn=n.new('ShaderNodeUVMap'); sp=n.new('ShaderNodeSeparateXYZ'); l.new(uvn.outputs[0],sp.inputs[0])
def M(op,a,b_=None,c=None):
    q=n.new('ShaderNodeMath'); q.operation=op
    for i,v in enumerate((a,b_,c)):
        if v is None: continue
        if isinstance(v,(int,float)): q.inputs[i].default_value=v
        else: l.new(v,q.inputs[i])
    return q.outputs[0]
U,V=sp.outputs[0],sp.outputs[1]
stU=M('ABSOLUTE',M('SUBTRACT',U,.75)); hem0=M('GREATER_THAN',V,.905)
hem=M('MAXIMUM',hem0,0); line=M('MULTIPLY',M('GREATER_THAN',V,.872),M('LESS_THAN',V,.884))
# pattern cells along the hem
cu=M('SUBTRACT',M('FRACT',M('MULTIPLY',U,46)),.5); cv=M('MULTIPLY',M('SUBTRACT',V,.948),12.5)
plus=M('MAXIMUM',M('MULTIPLY',M('LESS_THAN',M('ABSOLUTE',cu),.10),M('LESS_THAN',M('ABSOLUTE',cv),.30)),M('MULTIPLY',M('LESS_THAN',M('ABSOLUTE',cu),.30),M('LESS_THAN',M('ABSOLUTE',cv),.10)))
ring=M('LESS_THAN',M('ABSOLUTE',M('SUBTRACT',M('ABSOLUTE',cv),.46)),.045)
# the stole: a woven gold panel down the middle, edged with a line
inst=M('MULTIPLY',M('LESS_THAN',stU,.026),M('GREATER_THAN',V,.30)); edge_=M('MULTIPLY',M('MULTIPLY',M('GREATER_THAN',stU,.030),M('LESS_THAN',stU,.0335)),M('GREATER_THAN',V,.30))
su=M('MULTIPLY',M('SUBTRACT',U,.75),19); sv=M('SUBTRACT',M('FRACT',M('MULTIPLY',V,17)),.5)
sp1=M('MAXIMUM',M('MULTIPLY',M('LESS_THAN',M('ABSOLUTE',su),.075),M('LESS_THAN',M('ABSOLUTE',sv),.27)),M('MULTIPLY',M('LESS_THAN',M('ABSOLUTE',su),.23),M('LESS_THAN',M('ABSOLUTE',sv),.095)))
plus=M('ADD',M('MULTIPLY',plus,M('SUBTRACT',1,inst)),M('MULTIPLY',sp1,inst)); ring=M('MULTIPLY',ring,M('SUBTRACT',1,inst))
raised=M('MAXIMUM',plus,ring)
g=M('MAXIMUM',M('MAXIMUM',M('MAXIMUM',hem,inst),edge_),line)
mix=n.new('ShaderNodeMix'); mix.data_type='RGBA'; mix.inputs[6].default_value=(.87,.86,.845,1)
gm=n.new('ShaderNodeMix'); gm.data_type='RGBA'; gm.inputs[6].default_value=(.80,.44,.10,1); gm.inputs[7].default_value=(1,.76,.32,1); l.new(raised,gm.inputs[0]); l.new(gm.outputs[2],mix.inputs[7]); l.new(g,mix.inputs[0]); l.new(mix.outputs[2],b.inputs['Base Color'])
l.new(M('MULTIPLY',g,.92),b.inputs['Metallic']); l.new(M('SUBTRACT',.64,M('MULTIPLY',g,.36)),b.inputs['Roughness'])
bm=n.new('ShaderNodeBump'); bm.inputs['Strength'].default_value=.5; bm.inputs['Distance'].default_value=.02; l.new(M('MULTIPLY',raised,g),bm.inputs['Height']); l.new(bm.outputs[0],b.inputs['Normal'])
# ---------- helpers ----------
def link(o,m=None):
    if m: o.data.materials.append(m)
    return o
def smooth(o):
    for p in o.data.polygons: p.use_smooth=True
    return o
def mesh(name,v,f,m,sm=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(q) for q in v],[],f); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); link(o,m)
    if sm: smooth(o)
    return o
def box(c,s,m,bev=.04,seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c); o=bpy.context.object; o.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); link(o,m)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=seg; smooth(o)
    return o
def ball(c,r,m,scale=(1,1,1),seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=r,location=c); o=bpy.context.object; o.scale=scale; link(o,m); return smooth(o)
def cyl(a,b_,r,m,r2=None,seg=48,bev=0):
    a,b_=Vector(a),Vector(b_); d=b_-a
    bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=d.length,location=(a+b_)/2); o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); link(o,m); smooth(o)
    e=o.modifiers.new('es','EDGE_SPLIT'); e.split_angle=math.radians(40)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    return o
def tube(pts,r,m,closed=False,res=10):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=res; s=cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.use_cyclic_u=closed; s.use_smooth=True; o=bpy.data.objects.new('t',cu); sc.collection.objects.link(o); cu.materials.append(m); return o
def lathe(profile,c,m,seg=72):
    v=[];f=[];N=len(profile)
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in profile: v.append((c[0]+r*math.cos(a),c[1]+r*math.sin(a),c[2]+z))
    for i in range(seg):
        for j in range(N-1): f.append((i*N+j,((i+1)%seg)*N+j,((i+1)%seg)*N+j+1,i*N+j+1))
    return mesh('lathe',v,f,m)
# ---------- the controller ----------
def bez(p0,p1,p2,p3,n=14): return [tuple((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3)) for t in [i/n for i in range(n)]]
P=[]
P+=bez((-40,-6),(-40,-20),(-30,-24),(-18,-22)); P+=[(-18+36*i/10,-22) for i in range(10)]; P+=bez((18,-22),(30,-24),(40,-20),(40,-6)); P+=bez((40,-6),(40,10),(44,24),(32,26)); P+=bez((32,26),(22,28),(18,16),(12,12)); P+=[(12-24*i/8,12) for i in range(8)]; P+=bez((-12,12),(-18,16),(-22,28),(-32,26)); P+=bez((-32,26),(-44,24),(-40,10),(-40,-6))
K=.0305; HC=Vector((0,-.52,3.78)); TILT=math.radians(5)
head=[]
def hp(x,y,d=0): return (x*K,-d,-y*K) # svg to head space, d = towards the viewer
def shape(pts,ext,bev,m,closed=True,res=8,off=0):
    cu=bpy.data.curves.new('s','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=ext; cu.bevel_depth=bev; cu.bevel_resolution=res; cu.offset=off
    s=cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(q[0]*K,-q[1]*K,0,1)
    s.use_cyclic_u=True; s.use_smooth=True; o=bpy.data.objects.new('s',cu); sc.collection.objects.link(o); cu.materials.append(m); o.rotation_euler=(math.pi/2,0,0); head.append(o); return o
body=shape(P,.06,.26,porcelain,res=14,off=-.22)
def inset(pts,sx,sy): return [(x*sx,y*sy) for x,y in pts]
FR=.323 # how far the flat front is from the centre
g1=tube([hp(x,y,FR-.012) for x,y in inset(P,.80,.72)],.0145,goldp,True); head.append(g1)
# grips and a belt of gold round the side
pl=[(-28,-11),(-21,-11),(-21,-4),(-14,-4),(-14,3),(-21,3),(-21,10),(-28,10),(-28,3),(-35,3),(-35,-4),(-28,-4)]
cx,cy=-24.5,-.5; pl=[((x-cx)*.80+cx+1.2,(y-cy)*.80+cy) for x,y in pl]
d=shape(pl,.035,.018,gold,res=5); d.location=(0,-FR-.02,0)
d2=shape([((x-cx-1.2)*1.0+0+cx+1.2,y) for x,y in [( (px-cx-1.2)*1.22+cx+1.2,(py-cy)*1.22+cy) for px,py in pl]],.004,.012,enamel,res=4); d2.location=(0,-FR+.002,0)
for i,(x,y) in enumerate([(0,-7.2),(7.2,0),(-7.2,0),(0,7.2)]):
    c=hp(23.5+x,-.5+y,FR); o=ball(c,.098,gold,(1,.55,1)); head.append(o)
    o=ball((c[0],c[1]-.03,c[2]),.073,gem if i in(0,3) else goldp,(1,.62,1)); head.append(o)
# sleeping eyes and a calm mouth, inlaid in dark enamel
for sx in(-1,1): head.append(tube([hp(sx*6.4+3.9*math.cos(a),-3.6+2.7*math.sin(a),FR+.012) for a in [math.pi*i/16 for i in range(17)]],.017,enamel))
head.append(tube([hp(-3.6+7.2*i/12,5.2+1.5*math.sin(math.pi*i/12),FR+.012) for i in range(13)],.014,enamel))
# crown: a band and eight rays, one for each game
CZ=.62; seg=96; band=[]
prof=[(.72,-.12),(.76,-.10),(.77,-.06),(.745,-.035),(.745,.09),(.775,.115),(.775,.155),(.74,.175),(.70,.165),(.70,-.12)]
v=[];f=[];N=len(prof)
for i in range(seg):
    a=2*math.pi*i/seg
    for r_,z in prof: v.append((r_*math.cos(a),r_*.62*math.sin(a),CZ+z))
for i in range(seg):
    for j in range(N): f.append((i*N+j,((i+1)%seg)*N+j,((i+1)%seg)*N+(j+1)%N,i*N+(j+1)%N))
head.append(mesh('band',v,f,gold))
for i in range(9):
    a=math.radians(-160+i*17.5); c=(.752*math.cos(a),.752*.62*math.sin(a),CZ+.028); head.append(ball(c,.052 if i%2 else .068,gem if i%2==0 else porcelain,(1,.7,1)))
tips=[]
for i in range(8):
    th=math.radians(-66.5+19*i); L=1.27-.13*(abs(i-3.5)-.5); bx=.60*math.sin(th); by=-.24*math.cos(th)-.02; base=Vector((bx,by,CZ+.12)); di=Vector((math.sin(th),.06,math.cos(th))).normalized(); side=di.cross(Vector((0,-1,0))).normalized(); fw=side.cross(di).normalized()
    w0,w1=.084,.126; pts=[]
    rings=[(0,w0,.028),(.30,w1,.036),(.72,w0*.62,.024),(1,.012,.008)]; vv=[]
    for q,ww,tt in rings:
        c=base+di*L*q; vv+=[c+side*ww,c+fw*tt*1.5,c-side*ww,c-fw*tt]
    ff=[]
    for q in range(3):
        for s_ in range(4): ff.append((q*4+s_,q*4+(s_+1)%4,(q+1)*4+(s_+1)%4,(q+1)*4+s_))
    ff+= [(0,3,2,1),(12,13,14,15)]
    o=mesh('ray',vv,ff,gold,False); q=o.modifiers.new('b','BEVEL'); q.width=.006; q.segments=2; head.append(o)
    tip=base+di*(L+.055); tips.append(tip); head.append(ball(tip,.086 if i not in(3,4) else .104,gem)); head.append(ball(base+di*(L-.02),.044,goldp))
R0=Matrix.Translation(HC)@Matrix.Rotation(TILT,4,'X')
for o in head: o.matrix_world=R0@o.matrix_world if o.type!='CURVE' or o.rotation_euler.x==0 else R0@(Matrix.Translation(o.location)@Matrix.Rotation(math.pi/2,4,'X'))
# ---------- robe ----------
z=np.load('robe.npz'); co=z['co']; fc=z['faces']; uv=z['uv']; S=int(z['S'])
o=mesh('robe',co.tolist(),fc.tolist(),robe); ul=o.data.uv_layers.new(name='UVMap')
for poly in o.data.polygons:
    us=[uv[o.data.loops[li].vertex_index][0] for li in poly.loop_indices]; wrap=max(us)-min(us)>.5
    for li in poly.loop_indices:
        a,b2=uv[o.data.loops[li].vertex_index]; ul.data[li].uv=(a+1 if wrap and a<.5 else a,b2)
q=o.modifiers.new('sm','SMOOTH'); q.factor=.5; q.iterations=2; q=o.modifiers.new('ss','SUBSURF'); q.levels=1; q.render_levels=1; q=o.modifiers.new('so','SOLIDIFY'); q.thickness=.022
# ermine collar: thousands of soft tufts on a cape shape
def cape(a,t): # a around, t 0 (neck) .. 1 (edge)
    fr=max(0,-math.sin(a)); r_=.32+(.88+.06*fr)*t; x=r_*1.22*math.cos(a)*(1-.10*t**3); y=.02+r_*.80*math.sin(a); zz=3.26-.10*t-.92*t**1.75-.16*fr*t; return Vector((x,y,zz))
v=[];f=[];NA,NT=96,18
for i in range(NA):
    for j in range(NT+1): v.append(cape(2*math.pi*i/NA,j/NT))
for i in range(NA):
    for j in range(NT): f.append((i*(NT+1)+j,((i+1)%NA)*(NT+1)+j,((i+1)%NA)*(NT+1)+j+1,i*(NT+1)+j+1))
mesh('cape',v,f,fur)
def tufts(n_,m,ln,wd,sel=None,seed=1):
    rr=random.Random(seed); v=[];f=[]
    for _ in range(n_):
        t=math.sqrt(rr.uniform(.02,1.04)); a=rr.uniform(0,2*math.pi)
        if sel and not sel(a,t): continue
        p=cape(a,t); q=cape(a,t+.03); down=(q-p).normalized(); aa=cape(a+.02,t)-p; nn=aa.cross(down).normalized(); nn=nn if nn.z>0 or nn.y<0 else -nn
        d_=(down+nn*rr.uniform(.15,.55)+aa.normalized()*rr.uniform(-.35,.35)).normalized(); L=ln*rr.uniform(.7,1.3); s1=d_.cross(nn).normalized()*wd; k=len(v); mid=p+d_*L*.55+nn*.012
        v+=[p-s1,p+s1,mid+s1*.8,mid-s1*.8,p+d_*L]; f+=[(k,k+1,k+2,k+3),(k+3,k+2,k+4)]
    return mesh('tuft',v,f,m,False)
tufts(34000,fur,.115,.0085)
v=[];f=[];rr=random.Random(3)
for ri,t in enumerate((.34,.58,.80,.97)):
    cnt=(9,15,20,24)[ri]
    for i in range(cnt):
        a=2*math.pi*(i+.5*(ri%2))/cnt+rr.uniform(-.05,.05); p=cape(a,t); down=(cape(a,t+.03)-p).normalized(); aa=(cape(a+.02,t)-p).normalized(); nn=aa.cross(down).normalized(); nn=nn if nn.z>0 or nn.y<0 else -nn
        for h_ in range(16):
            off=aa*rr.uniform(-.022,.022)+nn*.035; d_=(down+nn*rr.uniform(.05,.3)+aa*rr.uniform(-.12,.12)).normalized(); s1=aa*.006; k=len(v); b0=p+off; v+=[b0-s1,b0+s1,b0+d_*.17]; f+=[(k,k+1,k+2)]
mesh('tails',v,f,furb,False)
# brooch: a gold sun with a plus sign
bc=cape(-math.pi/2,.80)+Vector((0,-.14,-.04))
o=cyl(bc+Vector((0,.05,0)),bc+Vector((0,-.03,0)),.17,gold,bev=.015); o=cyl(bc+Vector((0,-.02,0)),bc+Vector((0,-.045,0)),.13,porcelain,bev=.01)
for s_ in((.17,.055),(.055,.17)): box(bc+Vector((0,-.055,0)),(s_[0],.03,s_[1]),goldp,.008,2)
for i in range(16):
    a=2*math.pi*i/16; ball(bc+Vector((.185*math.cos(a),0,.185*math.sin(a))),.024,goldp,seg=20)
# ---------- hands, sceptre, orb ----------
def sleeve(e,h):
    e,h=Vector(e),Vector(h); d=(h-e).normalized(); cyl(e,h-d*.10,.20,robe,.235); q=h-d*.10; cyl(q-d*.05,q+d*.05,.245,gold,.25,bev=.02); cyl(q+d*.04,q+d*.16,.17,porcelain,.15)
RH=(-1.62,-1.42,2.16); LH=(1.60,-1.42,2.52)
sleeve((-1.45,-.35,2.08),RH); sleeve((1.45,-.35,2.16),LH)
c=Vector(RH); ball(c,.20,porcelain,(1,1,.95))
for i in range(4): ball(c+Vector((-.085,-.115,.135-.09*i)),.072,porcelain,(1.55,1.05,.72))
ball(c+Vector((.10,-.13,.12)),.07,porcelain,(1,1.4,.8))
c=Vector(LH); ball(c,.19,porcelain,(1.1,1,.62))
for i in range(4):
    a_=math.radians(-150+40*i); tube([c+Vector((.13*math.cos(a_),.13*math.sin(a_),.03)),c+Vector((.25*math.cos(a_),.25*math.sin(a_),.07)),c+Vector((.30*math.cos(a_),.30*math.sin(a_),.17)),c+Vector((.29*math.cos(a_),.29*math.sin(a_),.26))],.062,porcelain); ball(c+Vector((.29*math.cos(a_),.29*math.sin(a_),.26)),.062,porcelain,seg=24)
tube([c+Vector((-.13,.02,.04)),c+Vector((-.25,.02,.10)),c+Vector((-.29,.0,.20))],.065,porcelain); ball(c+Vector((-.29,0,.20)),.065,porcelain,seg=24)
sx,sy=RH[0]+.01,RH[1]-.06
cyl((sx,sy,.05),(sx,sy,4.02),.05,gold)
for zz,rr_ in((.12,.11),(1.62,.08),(1.80,.095),(2.52,.095),(2.70,.08),(3.55,.09)): lathe([(.045,-.07),(rr_,-.03),(rr_+.012,0),(rr_,.03),(.045,.07)],(sx,sy,zz),goldp,40)
cyl((sx,sy,2.74),(sx,sy,3.50),.058,porcelain); cyl((sx,sy,.85),(sx,sy,1.56),.058,porcelain)
lathe([(.045,-.16),(.12,-.10),(.21,-.03),(.235,.02),(.22,.06),(.12,.075),(.06,.12),(.05,.22),(.05,.5)],(sx,sy,3.92),gold,56)
SB=(sx,sy,4.60); ball(SB,.29,porcelain); 
o=lathe([(.298,-.032),(.306,0),(.298,.032)],SB,goldp,64)
for i in range(4):
    a=math.pi/2*i+math.pi/4; tube([(sx+.215*math.cos(a)*math.sin(t_)*1.40,sy+.215*math.sin(a)*math.sin(t_)*1.40,4.29+.12*(1-math.cos(t_))) for t_ in [1.5*j/10 for j in range(11)]],.018,goldp)
OB=(LH[0],LH[1]-.02,LH[2]+.78); ball(OB,.31,goldp); lathe([(.316,-.036),(.324,0),(.316,.036)],OB,porcelain,64)
for i in range(12):
    a=2*math.pi*i/12; ball((OB[0]+.324*math.cos(a),OB[1]+.324*math.sin(a),OB[2]),.027,gem if i%2 else goldp,seg=20)
box((OB[0],OB[1],OB[2]+.50),(.105,.105,.38),goldp,.016); box((OB[0],OB[1],OB[2]+.53),(.35,.105,.105),goldp,.016); ball((OB[0],OB[1]-.055,OB[2]+.53),.05,gem,seg=24)
for s_ in(-1,1):
    c=Vector((s_*.56,-1.86,.13)); ball(c,.24,porcelain,(1,1.5,.72)); lathe([(.0,-.02),(.27,-.02),(.285,.02),(.27,.06),(.0,.06)],(c.x,c.y,.0),gold); o=ball(c+Vector((0,-.16,.03)),.17,gold,(1.12,1.0,.72)); cyl((s_*.58,-1.58,.18),(s_*.6,-1.5,.62),.20,porcelain)
# ---------- throne: a niche with a shell ----------
def arch_pts(r_,z0,z1,y,n_=40): return [(-r_,y,z0)]+[(-r_*math.cos(math.pi*i/n_),y,z1+r_*math.sin(math.pi*i/n_)) for i in range(n_+1)]+[(r_,y,z0)]
def slab(ro,ri,z0,z1,y0,y1,m,bev=.03):
    a=arch_pts(ro,z0,z1,0); b_=arch_pts(ri,z0,z1,0); v=[];f=[];n_=len(a)
    for y in(y0,y1):
        v+=[(p[0],y,p[2]) for p in a]; v+=[(p[0],y,p[2]) for p in b_]
    for i in range(n_-1):
        f+=[(i,i+1,n_+i+1,n_+i),(2*n_+i+1,2*n_+i,3*n_+i,3*n_+i+1),(i+1,i,2*n_+i,2*n_+i+1),(n_+i,n_+i+1,3*n_+i+1,3*n_+i)]
    f+=[(0,n_,3*n_,2*n_),(n_-1,2*n_+n_-1,3*n_+n_-1,n_+n_-1)]
    o=mesh('slab',v,f,m); e=o.modifiers.new('b','BEVEL'); e.width=bev; e.segments=3; e.limit_method='ANGLE'; q=o.modifiers.new('wn','WEIGHTED_NORMAL'); return o
ZS=4.92
slab(2.26,1.92,.3,ZS,.55,1.35,marble,.05); slab(2.60,2.26,.3,ZS,.80,1.5,marble,.05)
tube(arch_pts(1.90,1.0,ZS,.56),.05,gold); tube(arch_pts(2.27,.4,ZS,.60),.065,gold); tube(arch_pts(2.61,.4,ZS,.84),.05,gold)
for i in range(33): # beading on the arch
    a=math.pi*i/32; ball((-2.09*math.cos(a),.545,ZS+2.09*math.sin(a)),.056,goldp,seg=20)
for s_ in(-1,1):
    for i in range(20): ball((s_*2.09,.545,ZS-.205-.205*i),.056,goldp,seg=20)
# scallop shell
FC=Vector((0,.98,4.05)); ribs=17; v=[];f=[];NA,NR=ribs*12,26
for i in range(NA+1):
    a=math.radians(-104)+math.radians(208)*i/NA; ph=i/NA*ribs; bump=abs(math.sin(math.pi*ph))**.75
    # distance from the fan centre to the arch edge along this ray
    dx,dz=math.sin(a),math.cos(a); lo,hi=0,4.5
    for _ in range(26):
        md=(lo+hi)/2; x_,z_=dx*md,FC.z+dz*md; ins=(abs(x_)<1.92 and (z_<ZS or x_*x_+(z_-ZS)**2<1.92**2)); lo,hi=(md,hi) if ins else (lo,md)
    for j in range(NR+1):
        t=j/NR; rad=lo*t; dep=.42*math.sin(t*math.pi/2)**.8*(1-t**6*.75); v.append((dx*rad,FC.y+dep*.9-.12*bump*t-.0,FC.z+dz*rad))
for i in range(NA):
    for j in range(NR): f.append((i*(NR+1)+j,(i+1)*(NR+1)+j,(i+1)*(NR+1)+j+1,i*(NR+1)+j+1))
mesh('shell',v,f,marble)
for k in range(1,ribs): # gold in the grooves
    i=k*12; tube([(v[i*(NR+1)+j][0],v[i*(NR+1)+j][1]-.012,v[i*(NR+1)+j][2]) for j in range(5,NR+1)],.017,gold)
box((0,1.45,2.3),(3.9,.1,4.2),marble,.01)
# keystone and finials
KZ=ZS+1.86; kv=[(-.27,.40,KZ),(.27,.40,KZ),(.38,.40,KZ+.86),(-.38,.40,KZ+.86),(-.27,1.0,KZ),(.27,1.0,KZ),(.38,1.0,KZ+.86),(-.38,1.0,KZ+.86)]
o=mesh('key',kv,[(0,1,2,3),(5,4,7,6),(4,0,3,7),(1,5,6,2),(3,2,6,7),(4,5,1,0)],gold,False); q=o.modifiers.new('b','BEVEL'); q.width=.03; q.segments=3
for s_ in((.33,.11),(.11,.33)): box((0,.37,KZ+.46),(s_[0],.06,s_[1]),porcelain,.02,3)
for s_ in(-1,1):
    lathe([(.0,.0),(.20,.0),(.22,.05),(.16,.10),(.10,.20),(.14,.30),(.23,.42),(.25,.55),(.20,.70),(.09,.80),(.05,.88),(.0,.92)],(s_*2.44,1.05,ZS+1.12),gold,40)
# seat and arms
box((0,.0,.55),(3.0,2.0,1.02),marble,.05)
for s_ in(-1,1):
    box((s_*1.42,-.25,.86),(.50,1.9,1.72),marble,.06); box((s_*1.42,-.25,1.72),(.60,2.0,.13),gold,.05)
    c=Vector((s_*1.42,-1.24,1.30)); cyl(c,c+Vector((0,-.05,0)),.225,gold,bev=.015); cyl(c+Vector((0,-.045,0)),c+Vector((0,-.075,0)),.175,porcelain,bev=.01)
    if s_<0:
        for q_ in((.22,.075),(.075,.22)): box(c+Vector((0,-.09,0)),(q_[0],.05,q_[1]),goldp,.012,3)
    else:
        for x_,z_ in((0,.085),(.085,0),(-.085,0),(0,-.085)): ball(c+Vector((x_,-.08,z_)),.047,goldp,(1,.6,1),24)
    tube([(s_*1.42-.19,-1.205,.32),(s_*1.42-.19,-1.205,1.00),(s_*1.42+.19,-1.205,1.00),(s_*1.42+.19,-1.205,.32)],.018,gold,True)
# steps, gold edges and a runner
zz=0
for i in range(6):
    w_=6.2+1.5*i; yf=-2.25-.66*i; box((0,yf/2+1.2,-.11-.24*i),(w_,abs(yf)+2.4,.24),marble,.025); tube([(-w_/2,yf+.012,-.012-.24*i),(w_/2,yf+.012,-.012-.24*i)],.022,gold)
v=[];f=[];path=[(-1.2,.012)]
for i in range(6): path+=[(-2.27-.66*i,.012-.24*i),(-2.27-.66*i,.012-.24*(i+1))]
path+=[(-6.4,.012-.24*6)]
for y_,z_ in path: v+=[(-1.25,y_,z_),(1.25,y_,z_)]
for i in range(len(path)-1): f.append((2*i,2*i+1,2*i+3,2*i+2))
carpet=mat('carpet',(.88,.87,.85),.7,0,0,0,sheen=.4); n,l,b=nodes(carpet); tcx=n.new('ShaderNodeTexCoord'); sx_=n.new('ShaderNodeSeparateXYZ'); l.new(tcx.outputs['Object'],sx_.inputs[0]); ax=M('ABSOLUTE',sx_.outputs[0]); gb=M('MAXIMUM',M('MULTIPLY',M('GREATER_THAN',ax,.98),M('LESS_THAN',ax,1.17)),M('MULTIPLY',M('GREATER_THAN',ax,.88),M('LESS_THAN',ax,.92))); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(.88,.87,.85,1); mx.inputs[7].default_value=(.90,.52,.13,1); l.new(gb,mx.inputs[0]); l.new(mx.outputs[2],b.inputs['Base Color']); l.new(M('MULTIPLY',gb,.85),b.inputs['Metallic']); l.new(M('SUBTRACT',.7,M('MULTIPLY',gb,.35)),b.inputs['Roughness'])
o=mesh('runner',v,f,carpet,False)
# flanking columns
for s_ in(-1,1):
    cx_,cy_=s_*3.85,.75; prof=[]
    v=[];f=[];FL=20; NA=FL*8; hs=[(.46,0),(.455,1.5),(.44,3.4),(.41,5.4),(.38,7.3)]
    for h_i,(r_,z_) in enumerate(hs):
        for i in range(NA):
            a=2*math.pi*i/NA; g_=abs(math.sin(FL*a/2))**.6; rr_=r_*(.92+.08*g_) if False else r_-(.045*(1-abs(math.cos(FL*a/2))**1.6)); v.append((cx_+rr_*math.cos(a),cy_+rr_*math.sin(a),z_+.35))
    for h_i in range(len(hs)-1):
        for i in range(NA): f.append((h_i*NA+i,h_i*NA+(i+1)%NA,(h_i+1)*NA+(i+1)%NA,(h_i+1)*NA+i))
    mesh('column',v,f,marble)
    box((cx_,cy_,.06),(1.18,1.18,.14),marble,.03); lathe([(.0,.0),(.56,.0),(.60,.05),(.57,.11),(.50,.13),(.54,.19),(.51,.24),(.45,.25)],(cx_,cy_,.12),gold)
    lathe([(.35,0),(.40,.03),(.38,.07),(.36,.12),(.42,.30),(.58,.50),(.62,.55),(.0,.56)],(cx_,cy_,7.63),gold); box((cx_,cy_,8.26),(1.35,1.35,.16),marble,.03); lathe([(.0,0),(.30,.0),(.24,.06),(.12,.12),(.12,.20),(.34,.30),(.56,.46),(.62,.58),(.55,.56),(.30,.42),(.0,.40)],(cx_,cy_,8.34),gold)
# ---------- camera ----------
cam=bpy.data.cameras.new('c'); co_=bpy.data.objects.new('c',cam); sc.collection.objects.link(co_); sc.camera=co_
co_.location=(0,-11.4,.85); tgt=Vector((0,0,3.72)); co_.rotation_euler=(tgt-co_.location).to_track_quat('-Z','Y').to_euler(); cam.sensor_fit='HORIZONTAL'; cam.lens=float(A.get('lens','46')); cam.sensor_width=36
# ---------- render set-up ----------
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.02; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=7; cy.diffuse_bounces=3; cy.glossy_bounces=4; cy.sample_clamp_indirect=6; cy.caustics_reflective=False; cy.caustics_refractive=False
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.film_transparent=True
if 'crop' in A:
    x0,x1,y0,y1=map(float,A['crop'].split(',')); sc.render.use_border=True; sc.render.use_crop_to_border=True; sc.render.border_min_x=x0; sc.render.border_max_x=x1; sc.render.border_min_y=1-y1; sc.render.border_max_y=1-y0
if 1:  sc.render.threads_mode='AUTO'
sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'
sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_mode='RGBA'; sc.render.image_settings.color_depth='16'
world=bpy.data.worlds.new('w'); sc.world=world; world.use_nodes=True
def sky(stops,strength):
    nt=world.node_tree; nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputWorld'); bg=nt.nodes.new('ShaderNodeBackground'); tc=nt.nodes.new('ShaderNodeTexCoord'); se=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-1; ramp=nt.nodes.new('ShaderNodeValToRGB'); el=ramp.color_ramp.elements
    while len(el)>1: el.remove(el[-1])
    for i,(p,c) in enumerate(stops):
        q=el[0] if i==0 else el.new(p); q.position=p; q.color=(*c,1)
    L_=nt.links; L_.new(tc.outputs['Generated'],se.inputs[0]); L_.new(se.outputs[2],mr.inputs[0]); L_.new(mr.outputs[0],ramp.inputs[0]); L_.new(ramp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=strength; L_.new(bg.outputs[0],out.inputs[0])
lights=[]
def area(loc,look,size,power,col,spread=180):
    d=bpy.data.lights.new('a','AREA'); d.energy=power; d.color=col; d.shape='RECTANGLE'; d.size,d.size_y=size; d.spread=math.radians(spread); o=bpy.data.objects.new('a',d); o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); o.visible_camera=False; lights.append(o); return o
def clear():
    for o in lights: bpy.data.objects.remove(o,do_unlink=True)
    lights.clear()
def setup(p):
    clear(); gm_=gem.node_tree.nodes['Principled BSDF']; gm_.inputs['Emission Strength'].default_value=0
    if p=='storm': # cold dusk: enough to read the shapes
        sky([(0,(.010,.012,.022)),(.46,(.020,.025,.050)),(.54,(.075,.095,.18)),(1,(.030,.036,.075))],1.0)
        area((-6,-7,10),(0,0,3),(4,4),230,(.60,.72,1)); area((6,3.5,8),(0,0,4),(2,6),620,(.55,.68,1)); area((-6,4,7),(0,0,4),(2,6),420,(.5,.62,1))
    if p=='key': # warm light from high in front, falling across him
        sky([(0,(.05,.025,.01)),(.45,(.13,.07,.03)),(.55,(.42,.25,.11)),(.7,(.16,.10,.05)),(1,(.10,.065,.035))],.5)
        area((-4.5,-7.5,9.5),(0,-.3,3.2),(2.2,2.2),760,(1,.82,.56)); area((5.5,-5,3.5),(0,0,3),(1.5,4),120,(1,.72,.40))
    if p=='halo': # the sun behind him
        sky([(0,(.03,.014,.004)),(.5,(.12,.06,.018)),(1,(.07,.035,.012))],.3)
        area((0,.30,4.25),(0,2.2,4.6),(2.8,3.0),170,(1,.70,.32)); area((-3.4,3.6,7.4),(0,-.4,3.4),(1.6,2.5),1250,(1,.70,.34)); area((3.4,3.6,7.4),(0,-.4,3.4),(1.6,2.5),1250,(1,.70,.34)); area((0,3.4,9.6),(0,-.6,3.6),(3,1.2),1100,(1,.74,.40))
    if p=='bolt': # lightning, high on the right
        sky([(0,(.02,.024,.04)),(.5,(.08,.10,.17)),(1,(.04,.055,.10))],.3)
        area((7.0,-6.0,10.0),(0,0,3.2),(.8,.8),1500,(.80,.88,1)); area((-7,3,6),(0,0,4),(2,5),260,(.62,.74,1))
for p in PASS:
    setup(p); t0=time.time(); sc.render.filepath=HERE+f'{OUT}-{p}.exr'; bpy.ops.render.render(write_still=True); print(p,round(time.time()-t0,1),'s',flush=True)
# where things are on the picture, for the overlay
from bpy_extras.object_utils import world_to_camera_view as wc
import json
f2=lambda p:[round(wc(sc,co_,Vector(p)).x,4),round(1-wc(sc,co_,Vector(p)).y,4)]
hw=lambda p:R0@Vector(p)
json.dump({'tips':[f2(hw(t_)) for t_ in tips],'ball':f2(SB),'orb':f2(OB),'columns':[f2((s_*3.85,.75,9.0)) for s_ in(-1,1)],'shell':f2(FC),'keystone':f2((0,.4,KZ+.86)),'floor':f2((0,-2.25,0)),'eyeL':f2(hw(hp(-6.4,-3.2,FR))),'eyeR':f2(hw(hp(6.4,-3.2,FR))),'mouth':f2(hw(hp(0,5.6,FR))),'head':f2(HC),'unit':abs(f2(hw(hp(10,0,FR)))[0]-f2(hw(hp(0,0,FR)))[0])/10},open(HERE+f'{OUT}.json','w'))
