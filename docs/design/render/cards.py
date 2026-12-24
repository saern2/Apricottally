import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
out,which,w,h,s=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]);HERE=os.path.dirname(os.path.abspath(__file__))
random.seed(3);S=reset(w,h,s);BG={'check':'#E9A06B','month':'#20385F','back':'#C9D3E2','safe':'#14243D'}[which]
b=S.world.node_tree.nodes['Background'];b.inputs[0].default_value=hexc('#C9D6EE');b.inputs[1].default_value=.35
# seamless backdrop
bm=mat('bd',BG,.75);v=[];n=24
for i in range(n+1):
    a=i/n*math.pi/2;y=3+2*math.sin(a);z=2-2*math.cos(a);v+=[(-14,y,z),(14,y,z)]
v=[(-14,-12,0),(14,-12,0)]+v+[(-14,5,14),(14,5,14)];me=bpy.data.meshes.new('bd');me.from_pydata(v,[],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(v)//2-1)])
for p in me.polygons:p.use_smooth=True
me.materials.append(bm);bpy.context.collection.objects.link(bpy.data.objects.new('bd',me))
paper=mat('paper','#F3EBDD',.85);navy=mat('navy','#1A2E50',.5,bump=(170,.25));ap=mat('ap','#F2994A',.5,bump=(170,.2));cream=mat('cream','#E9DCC6',.6,bump=(170,.2));brass=mat('brass','#C9964F',.25,1);wood=mat('wood','#8A5433',.45,coat=.2);ink=mat('ink','#26364F',.8)
glass=mat('glass','#FFFFFF',.0,trans=1);glass.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value=1.2
def ledger(x,y,z,W,D,T,m,rot=0,lab=True):
    "closed book lying flat"
    def P(dx,dy):c,s_=math.cos(rot),math.sin(rot);return x+dx*c-dy*s_,y+dx*s_+dy*c
    r=(0,0,rot);box(*P(0,0),z,W,D,.035,m,.012,r);box(*P(0,0),z+T-.035,W,D,.035,m,.012,r);box(*P(-W/2+.02,0),z,.05,D,T,m,.02,r,4)
    box(*P(.0,0),z+.035,W-.08,D-.08,T-.07,paper,.003,r)
    for k in range(int((T-.09)/.018)):box(*P(.0,0),z+.05+k*.018,W-.072,D-.072,.0035,cream,0,r)
    if lab:box(*P(.1,0),z+T,W*.4,D*.24,.004,paper,.002,r)
if which=='check':
    o=box(0,0,.0,2.5,3.3,.09,navy,.04,(0,0,.18),4)
    me=bpy.data.meshes.new('p');me.from_pydata([(-1.12,-1.5,.105),(1.12,-1.5,.105),(1.12,1.5,.105),(-1.12,1.5,.105)],[],[(0,1,2,3)]);u=me.uv_layers.new()
    for q,c in enumerate([(0,0),(1,0),(1,1),(0,1)]):u.data[q].uv=c
    m=bpy.data.materials.new('pg');m.use_nodes=True;t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(HERE+'/pageR.png');m.node_tree.links.new(t.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color']);me.materials.append(m);p=bpy.data.objects.new('p',me);bpy.context.collection.objects.link(p);p.rotation_euler=(0,0,.18)
    box(-.3,1.55,.09,.9,.2,.12,brass,.03,(0,0,.18),4)
    # magnifier standing slightly proud
    c=(.25,-.35,.62);R=(.34,-.12,0)
    bpy.ops.mesh.primitive_torus_add(major_radius=.78,minor_radius=.065,major_segments=128,minor_segments=24,location=c,rotation=R);bpy.context.object.data.materials.append(brass)
    for q in bpy.context.object.data.polygons:q.use_smooth=True
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=.77,location=c,rotation=R);g=bpy.context.object;g.scale=(1,1,.34);g.data.materials.append(glass);[setattr(q,'use_smooth',True) for q in g.data.polygons];glass.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value=1.45
    from mathutils import Euler
    dr=Euler(R).to_matrix()@Vector((.72,-.69,0));e=Vector(c)+dr*1.68;hh=cyl(0,0,-.65,.105,1.35,wood,.03);hh.location=e;hh.rotation_euler=dr.to_track_quat('Z','Y').to_euler()
    e=Vector(c)+dr*.92;hh=cyl(0,0,-.1,.08,.3,brass,.01);hh.location=e;hh.rotation_euler=dr.to_track_quat('Z','Y').to_euler()
    cam((-.8,-4.9,5.3),(.3,-.3,.2),52)
elif which=='month':
    box(0,.1,0,4.3,1.35,.1,wood,.02);box(-2.1,.1,.1,.08,1.35,1.2,wood,.02);box(2.1,.1,.1,.08,1.35,1.2,wood,.02)
    ms='JFMAMJJASOND';x=-1.88
    for i in range(12):
        m=ap if i==11 else(navy if i%3 else cream);T=.31;pull=-.28 if i==11 else 0
        box(x+T/2,.1+pull,.1,T-.012,1.1,1.72,m,.03,seg=4);box(x+T/2,-.45+pull,1.05,T*.66,.012,.42,paper,.004)
        bpy.ops.object.text_add(location=(x+T/2,-.459+pull,1.19),rotation=(math.pi/2,0,0));t=bpy.context.object;t.data.body=ms[i];t.data.size=.2;t.data.align_x='CENTER';t.data.extrude=.001;t.data.font=bpy.data.fonts.load(HERE+'/PublicSans.ttf');t.data.materials.append(ink)
        bpy.ops.mesh.primitive_torus_add(major_radius=.055,minor_radius=.012,location=(x+T/2,-.452+pull,.42),rotation=(math.pi/2,0,0));bpy.context.object.data.materials.append(brass);x+=T+.003
    cam((-1.5,-7.2,2.5),(0,0,.86),50)
elif which=='back':
    z=0
    for i,(m,T) in enumerate([(navy,.42),(cream,.34),(navy,.36),(ap,.3),(cream,.4),(navy,.32),(cream,.28)]):
        W_=2.3-.1*random.random();rr=random.uniform(-.2,.2);xx=random.uniform(-.1,.1);ledger(xx,0,z,W_,1.65,T,m,rr,i==6)
        for k in range(3):box(xx+random.uniform(-.3,.5),random.uniform(-.28,-.1),z+.08+k*(T-.14)/3,1.3,1.6,.004,paper,0,(0,0,rr+random.uniform(-.13,.13)))
        z+=T+.004
    # one ledger propped open against the pile, loose sheets on the floor
    for k in range(5):box(-1.5+random.uniform(-.5,.4),-1.0+random.uniform(-.5,.4),.004*k+.002,.8,1.05,.003,paper,0,(0,0,random.uniform(-.9,.9)))
    box(1.45,-.72,.0,.32,1.15,1.6,navy,.03,(0,.24,.35),4)
    cam((-1.7,-7.4,3.3),(0,-.1,1.12),48)
else:
    cyl(0,0,0,1.42,.16,wood,.04,v=128);cyl(0,0,.16,1.3,.03,brass,.01,v=128)
    for(cx,cy,n_)in[(-.42,-.18,9),(.28,-.42,5),(.42,.3,14),(-.2,.48,12)]:
        for k in range(n_):cyl(cx+random.uniform(-.012,.012),cy+random.uniform(-.012,.012),.19+k*.082,.3,.076,brass,.012)
    # glass dome
    pr=[(1.18,0),(1.18,1.35)]+[(1.18*math.cos(a*math.pi/40),1.35+1.0*math.sin(a*math.pi/40)) for a in range(1,21)]
    N=96;v=[];f=[]
    for r_,zz in pr:
        for k in range(N):v.append((r_*math.cos(k*2*math.pi/N),r_*math.sin(k*2*math.pi/N),zz+.19))
    for i in range(len(pr)-1):
        for k in range(N):f.append((i*N+k,i*N+(k+1)%N,(i+1)*N+(k+1)%N,(i+1)*N+k))
    me=bpy.data.meshes.new('d');me.from_pydata(v,[],f);[setattr(q,'use_smooth',True) for q in me.polygons];glass.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value=1.45;gm=bpy.data.materials.new('dome');gm.use_nodes=True;t=gm.node_tree;t.nodes.clear();a=t.nodes.new('ShaderNodeBsdfTransparent');a.inputs[0].default_value=(.93,.96,1,1);gl=t.nodes.new('ShaderNodeBsdfGlossy');gl.inputs['Roughness'].default_value=.02;lw=t.nodes.new('ShaderNodeLayerWeight');lw.inputs[0].default_value=.07;mxs=t.nodes.new('ShaderNodeMixShader');ou=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(lw.outputs['Fresnel'],mxs.inputs[0]);t.links.new(a.outputs[0],mxs.inputs[1]);t.links.new(gl.outputs[0],mxs.inputs[2]);t.links.new(mxs.outputs[0],ou.inputs[0])
    me.materials.append(gm);o=bpy.data.objects.new('d',me);bpy.context.collection.objects.link(o);
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.12,location=(0,0,2.62));bpy.context.object.data.materials.append(brass);[setattr(q,'use_smooth',True) for q in bpy.context.object.data.polygons]
    cam((-1.2,-7.4,2.7),(0,0,1.25),56);area((-2.5,-5,3),(0,0,.7),1.2,260,'#FFE9CC')
area((-4.5,-3.5,6),(0,0,.6),2.6,620,'#FFE3C4');area((5,-1,3.5),(0,0,.8),2,260,'#FFA766' if which!='check' else '#FFFFFF');area((0,3.6,5.5),(0,0,1),2.5,300,'#BFD2FF')
S.render.image_settings.file_format='PNG';S.render.filepath=os.path.abspath(out);bpy.ops.render.render(write_still=True)
