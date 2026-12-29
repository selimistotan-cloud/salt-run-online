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
def arch_pts(r_,z0,z1,y,n_=40): return [(-r_,y,z0)]+[(-r_*math.cos(math.pi*i/n_),y,z1+r_*math.sin(math.pi*i/n_)) for i in range(n_+1)]+[(r_,y,z0)]
def slab(ro,ri,z0,z1,y0,y1,m,bev=.03):
    a=arch_pts(ro,z0,z1,0); b_=arch_pts(ri,z0,z1,0); v=[];f=[];n_=len(a)
    for y in(y0,y1):
        v+=[(p[0],y,p[2]) for p in a]; v+=[(p[0],y,p[2]) for p in b_]
    for i in range(n_-1):
        f+=[(i,i+1,n_+i+1,n_+i),(2*n_+i+1,2*n_+i,3*n_+i,3*n_+i+1),(i+1,i,2*n_+i,2*n_+i+1),(n_+i,n_+i+1,3*n_+i+1,3*n_+i)]
    f+=[(0,n_,3*n_,2*n_),(n_-1,2*n_+n_-1,3*n_+n_-1,n_+n_-1)]
    o=mesh('slab',v,f,m); e=o.modifiers.new('b','BEVEL'); e.width=bev; e.segments=3; e.limit_method='ANGLE'; q=o.modifiers.new('wn','WEIGHTED_NORMAL'); return o

import json
R_=.92; Z1=1.75
slab(R_+.13,R_,.0,Z1,-.16,.42,gold,.02); slab(R_+.42,R_+.13,.0,Z1,-.05,.50,marble,.04); tube(arch_pts(R_+.44,.0,Z1,-.03),.035,gold)
kv=[(-.13,-.24,Z1+R_-.06),(.13,-.24,Z1+R_-.06),(.20,-.24,Z1+R_+.52),(-.20,-.24,Z1+R_+.52),(-.13,.3,Z1+R_-.06),(.13,.3,Z1+R_-.06),(.20,.3,Z1+R_+.52),(-.20,.3,Z1+R_+.52)]
o=mesh('key',kv,[(0,1,2,3),(5,4,7,6),(4,0,3,7),(1,5,6,2),(3,2,6,7),(4,5,1,0)],gold,False); q=o.modifiers.new('b','BEVEL'); q.width=.02; q.segments=3
for s_ in(-1,1):
    box((s_*(R_+.27),.16,Z1),(.42,.80,.13),gold,.025); box((s_*(R_+.27),.16,.10),(.44,.84,.20),gold,.03)
for i in range(2): box((0,.12-.10*i,-.09-.17*i),(3.05+.35*i,1.25+.32*i,.17),marble,.025); tube([(-(1.525+.175*i),.12-.10*i-(.625+.16*i)-.0,-.012-.17*i),(1.525+.175*i,.12-.10*i-(.625+.16*i),-.012-.17*i)],.018,gold)
# broken rock underneath
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=1); o=bpy.context.object
for v in o.data.vertices:
    p=v.co.copy(); up=p.z>0; h=max(0,-p.z); w=1.72*(1-h**1.3*.86); n1=noise.noise(p*1.3+Vector((3,1,7)))*.55+noise.noise(p*3.1)*.24
    cell=noise.voronoi(p*2.4)[0]; n2=(cell[1]-cell[0])*.22
    q=1+n1*.42*min(1,h*3+.15)+n2*min(1,h*3)
    v.co=Vector((p.x*w*q,p.y*.80*w*q,(-.30-1.62*h**.85*(1+n1*.55)) if not up else -.30-.02*p.z))
link(o,marble); e=o.modifiers.new('es','EDGE_SPLIT'); e.split_angle=math.radians(28)
for a_,b_ in((-.7,.55),(.75,-.4),(.2,.8)):
    pts=[]
    for i in range(16):
        t=i/15; h=.05+t*.75; x=a_*(1-h*.7)+b_*.35*math.sin(t*5+a_*4)*.5; pts.append((x,-.80*1.0*(1-h**1.3*.80)*math.sqrt(max(.05,1-(x/(1.75*(1-h**1.3*.8)))**2))*1.05,-.32-1.45*h))
    tube(pts,.013,goldp)
for i in range(9):
    a_=rng.uniform(0,6.28); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=rng.uniform(.05,.13),location=(math.cos(a_)*rng.uniform(.7,1.7),-.5+.4*math.sin(a_),-1.2-rng.uniform(.0,1.0))); o=bpy.context.object; o.scale=(rng.uniform(.7,1.3),1,rng.uniform(.6,1.1)); o.rotation_euler=(rng.random()*3,rng.random()*3,0)
    for v in o.data.vertices: v.co*=1+.35*noise.noise(v.co*18+Vector((i*3,0,0)))
    link(o,marble)
cam=bpy.data.cameras.new('c'); co_=bpy.data.objects.new('c',cam); sc.collection.objects.link(co_); sc.camera=co_; cam.type='ORTHO'; cam.ortho_scale=5.95; cam.sensor_fit='VERTICAL'
co_.location=(0,-12,1.36); tgt=Vector((0,0,.36)); co_.rotation_euler=(tgt-co_.location).to_track_quat('-Z','Y').to_euler()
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
        gm_.inputs['Emission Strength'].default_value=4
    if p=='bolt': # lightning, high on the right
        sky([(0,(.02,.024,.04)),(.5,(.08,.10,.17)),(1,(.04,.055,.10))],.3)
        area((7.0,-6.0,10.0),(0,0,3.2),(.8,.8),1500,(.80,.88,1)); area((-7,3,6),(0,0,4),(2,5),260,(.62,.74,1))

def setup2(p):
    clear()
    if p=='storm': sky([(0,(.010,.012,.022)),(.46,(.020,.025,.050)),(.54,(.075,.095,.18)),(1,(.030,.036,.075))],1.0); area((-4,-7,8),(0,0,.6),(3,3),170,(.60,.72,1)); area((4,3,6),(0,0,1),(2,4),260,(.55,.68,1))
    if p=='lit': sky([(0,(.05,.025,.01)),(.45,(.16,.09,.035)),(.50,(.62,.38,.17)),(.60,(.95,.66,.34)),(.72,(.34,.21,.10)),(1,(.16,.10,.05))],.95); area((-3.5,-6,7.5),(0,0,.8),(1.6,1.6),330,(1,.83,.58)); area((0,.9,1.5),(0,-3,1.3),(1.5,2.2),120,(1,.76,.42)); area((0,2.6,4.6),(0,-.4,1),(2,1),260,(1,.72,.38))
for p in PASS:
    setup2(p); t0=time.time(); sc.render.filepath=HERE+f'{OUT}-{p}.exr'; bpy.ops.render.render(write_still=True); print(p,round(time.time()-t0,1),'s',flush=True)
from bpy_extras.object_utils import world_to_camera_view as wc
f2=lambda p:[round(wc(sc,co_,Vector(p)).x,4),round(1-wc(sc,co_,Vector(p)).y,4)]
json.dump({'left':f2((-R_,0,0)),'right':f2((R_,0,0)),'spring':f2((0,0,Z1)),'top':f2((0,0,Z1+R_)),'base':f2((0,0,0))},open(HERE+f'{OUT}.json','w'))
