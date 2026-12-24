import bpy,math,random
from mathutils import Vector
def hexc(h):
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)];return tuple(x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c)+(1,)
def reset(w,h,s,transparent=False):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';c=S.cycles;c.device='CPU';c.samples=s;c.use_denoising=True;c.use_adaptive_sampling=True;c.adaptive_threshold=.03;c.max_bounces=6;c.transmission_bounces=8
    S.render.resolution_x=w;S.render.resolution_y=h;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;return S
_m={}
def mat(n,col,rough=.6,metal=0,emit=0,trans=0,bump=None,coat=0):
    if n in bpy.data.materials:return bpy.data.materials[n]
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=hexc(col);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    b.inputs['Transmission Weight'].default_value=trans;b.inputs['Coat Weight'].default_value=coat
    if emit:b.inputs['Emission Color'].default_value=hexc(col);b.inputs['Emission Strength'].default_value=emit
    if bump:
        t=m.node_tree;n1=t.nodes.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=bump[0];bp=t.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump[1];bp.inputs['Distance'].default_value=.01;t.links.new(n1.outputs[0],bp.inputs['Height']);t.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
def brick(n,a,bb,mo,scale):
    m=mat(n,a,.85);t=m.node_tree;x=t.nodes.new('ShaderNodeTexBrick');c=t.nodes.new('ShaderNodeTexCoord');mp=t.nodes.new('ShaderNodeMapping');sw=t.nodes.new('ShaderNodeCombineXYZ');sp=t.nodes.new('ShaderNodeSeparateXYZ');ad=t.nodes.new('ShaderNodeMath')
    t.links.new(c.outputs['Object'],sp.inputs[0]);t.links.new(sp.outputs[0],ad.inputs[0]);t.links.new(sp.outputs[1],ad.inputs[1]);t.links.new(ad.outputs[0],sw.inputs[0]);t.links.new(sp.outputs[2],sw.inputs[1]);t.links.new(sw.outputs[0],x.inputs['Vector'])
    x.inputs['Color1'].default_value=hexc(a);x.inputs['Color2'].default_value=hexc(bb);x.inputs['Mortar'].default_value=hexc(mo);x.inputs['Scale'].default_value=scale;x.inputs['Mortar Size'].default_value=.012
    t.links.new(x.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color']);return m
def box(x,y,z,sx,sy,sz,m,bev=.01,rot=(0,0,0),seg=2):
    "centre x,y; base z"
    v=[(a*sx/2,b*sy/2,c*sz) for c in(0,1) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]
    me=bpy.data.meshes.new('b');me.from_pydata(v,[],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]);o=bpy.data.objects.new('b',me);bpy.context.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler=rot;me.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg
    return o
def cyl(x,y,z,r,h,m,bev=.0,rot=(0,0,0),v=64):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,vertices=v,location=(x,y,z+h/2),rotation=rot);o=bpy.context.object;o.data.materials.append(m)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=3;b.limit_method='ANGLE'
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    return o
def area(loc,to,size,e,col):
    l=bpy.data.lights.new('a','AREA');l.energy=e;l.size=size;l.color=hexc(col)[:3];o=bpy.data.objects.new('a',l);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def cam(loc,to,lens,shift=(0,0),dof=None):
    c=bpy.data.cameras.new('c');c.lens=lens;c.shift_x,c.shift_y=shift;o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=o
    if dof:c.dof.use_dof=True;c.dof.focus_distance=(Vector(to)-Vector(loc)).length;c.dof.aperture_fstop=dof
    return o
def pagemesh(sgn,W,D,img,H=.34):
    "one side of an open book, spine at x=0"
    nx=48;f=lambda t:H*(1-math.exp(-t*20))*(1-.22*t)+.03
    v=[];fc=[];uv=[]
    for j in(0,1):
        for i in range(nx+1):
            t=i/nx;v.append((sgn*t*W,(j-.5)*D,f(t)))
    n=nx+1
    for i in range(nx):
        q=(i,i+1,n+i+1,n+i);fc.append(q if sgn>0 else q[::-1])
    k=len(v)
    for j in(0,1):
        for i in range(nx+1):v.append((sgn*i/nx*W,(j-.5)*D,0))
    for i in range(nx):fc.append((i,k+i,k+i+1,i+1));fc.append((n+i,n+i+1,k+n+i+1,k+n+i))
    fc.append((nx,k+nx,k+n+nx,n+nx))
    me=bpy.data.meshes.new('pg');me.from_pydata(v,[],fc);u=me.uv_layers.new()
    for p in me.polygons:
        for li in p.loop_indices:
            a=v[me.loops[li].vertex_index];t=abs(a[0])/W;u.data[li].uv=(t if sgn>0 else 1-t,a[1]/D+.5)
    m=bpy.data.materials.new('pg');m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.8;tx=m.node_tree.nodes.new('ShaderNodeTexImage');tx.image=bpy.data.images.load(img);m.node_tree.links.new(tx.outputs[0],b.inputs['Base Color'])
    e=mat('edge','#EFE6D6',.9);me.materials.append(m);me.materials.append(e)
    for i,p in enumerate(me.polygons):p.material_index=0 if i<nx else 1;p.use_smooth=i<nx
    o=bpy.data.objects.new('pg',me);bpy.context.collection.objects.link(o);return o
