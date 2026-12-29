# Drape the robe over a seated dummy with a real cloth simulation, then save the mesh.
import bpy, math, time, numpy as np
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def capsule(a,b,r,name):
    a,b=Vector(a),Vector(b); d=b-a
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r,location=(0,0,0)); o=bpy.context.object; o.name=name
    me=o.data; L=d.length/2
    for v in me.vertices: v.co.z+= L if v.co.z>1e-5 else -L if v.co.z<-1e-5 else 0
    # split the equator so the middle is a clean tube
    o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); o.location=(a+b)/2; return o
def box(c,s,name):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c); o=bpy.context.object; o.scale=s; o.name=name; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    m=o.modifiers.new('b','BEVEL'); m.width=.05; m.segments=3; return o
col=[]
col+=[capsule((0,.12,1.35),(0,.08,2.45),.56,'torso')]
col+=[capsule((-.80,.05,2.66),(.80,.05,2.66),.33,'shoulders')]
for s in(-1,1):
    col+=[capsule((s*.32,.0,1.38),(s*.60,-1.25,1.46),.33,f'thigh{s}'), capsule((s*.60,-1.25,1.40),(s*.62,-1.36,.30),.27,f'shin{s}')]
    col+=[capsule((s*.95,.05,2.62),(s*1.42,-.22,2.06),.24,f'uparm{s}'), capsule((s*1.42,-.22,2.06),(s*1.50,-1.10,2.12 if s<0 else 2.42),.20,f'fore{s}')]
    col+=[box((s*1.42,-.25,.92),(.50,1.8,1.60),f'arm{s}')]
col+=[box((0,-.1,.52),(2.6,1.9,1.04),'seat'), box((0,-1.7,-.05),(9,1.6,.1),'floor0'), box((0,.95,3),(3.4,.2,6),'back')]
for o in col:
    o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.02; o.collision.cloth_friction=12
# the cloth: an oval sheet with a neck hole, longer at the front
R,S=100,360; verts=[]; faces=[]; uv=[]
for i in range(R+1):
    t=i/R
    for j in range(S):
        a=2*math.pi*j/S; c,s=math.cos(a),math.sin(a)
        front=max(0,-s); back=max(0,s)
        far=2.16+2.02*front**5.5+.55*front**1.5*(1-front)+.35*back
        r=.34+(far-.34)*t
        wave=.105*t**.8*min(r,2.6)*(math.sin(15*a+1.1*math.sin(3*a))+.45*math.sin(29*a+2.0))
        verts.append((r*c*1.06,.08+r*s,3.08+wave)); uv.append((j/S,t))
for i in range(R):
    for j in range(S): faces.append((i*S+j,i*S+(j+1)%S,(i+1)*S+(j+1)%S,(i+1)*S+j))
me=bpy.data.meshes.new('robe'); me.from_pydata(verts,[],faces); o=bpy.data.objects.new('robe',me); sc.collection.objects.link(o)
vg=o.vertex_groups.new(name='pin')
for i in range(5):
    vg.add(list(range(i*S,(i+1)*S)),1-.12*i,'REPLACE')
m=o.modifiers.new('cl','CLOTH'); st=m.settings
st.quality=7; st.mass=.35; st.tension_stiffness=22; st.compression_stiffness=22; st.shear_stiffness=6; st.bending_stiffness=.12
st.tension_damping=8; st.compression_damping=8; st.shear_damping=6; st.bending_damping=.6; st.air_damping=1.2; st.vertex_group_mass='pin'
cs=m.collision_settings; cs.collision_quality=3; cs.distance_min=.022; cs.use_self_collision=False
sc.frame_start=1; sc.frame_end=110; m.point_cache.frame_end=110
t=time.time()
for f in range(1,111):
    sc.frame_set(f)
    if f%22==0: print('frame',f,round(time.time()-t,1),'s',flush=True)
dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg); m2=ev.to_mesh(); co=np.empty(len(m2.vertices)*3); m2.vertices.foreach_get('co',co)
np.savez('robe.npz',co=co.reshape(-1,3),faces=np.array(faces),uv=np.array(uv),R=R,S=S)
print('saved',co.reshape(-1,3).min(0),co.reshape(-1,3).max(0))
