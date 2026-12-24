import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
out,w,h,s,view=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
random.seed(11);S=reset(w,h,s);HERE=os.path.dirname(os.path.abspath(__file__))
# dusk sky, screen-space gradient for camera, cool dome for light
t=S.world.node_tree;bg=t.nodes['Background'];lp=t.nodes.new('ShaderNodeLightPath');tc=t.nodes.new('ShaderNodeTexCoord');sp=t.nodes.new('ShaderNodeSeparateXYZ');r=t.nodes.new('ShaderNodeValToRGB');mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA'
t.links.new(tc.outputs['Window'],sp.inputs[0]);t.links.new(sp.outputs[1],r.inputs[0]);e=r.color_ramp.elements
for i,(p,c) in enumerate([(.0,'#E9935A'),(.5,'#E58F58'),(.62,'#A06A6C'),(.78,'#33476F'),(1,'#101F3B')]):
    k=e[i] if i<2 else e.new(p);k.position=p;k.color=hexc(c)
mx.inputs[6].default_value=hexc('#5F7FB4');t.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);t.links.new(r.outputs[0],mx.inputs[7]);t.links.new(mx.outputs[2],bg.inputs[0]);bg.inputs[1].default_value=.85
stucco=mat('stucco','#EDE4D6',.85,bump=(60,.15));navy=mat('navyclad','#1E3354',.55);stone=mat('stone','#B9AFA2',.8);dark=mat('dark','#1A2130',.4);metal=mat('metal','#3A4354',.35,.8);wood=mat('wood','#A5673C',.6);roof=mat('roof','#39435A',.7);glass=mat('glass','#22344F',.08,.3);door=mat('door','#F2994A',.45)
rb=brick('brick','#A9573A','#8E452E','#C2A995',15);rb2=brick('brick2','#D8C7B0','#C9B59B','#E9DFCF',15)
lit=[mat('lit1','#FFC47A',.5,emit=2.6),mat('lit2','#FFD9A0',.5,emit=1.7),mat('lit3','#FFB060',.5,emit=1.3)]
frame=mat('frame','#20293A',.4)
def window(x,y,z,ww,hh,axis):
    m=random.choice(lit) if random.random()<.5 else glass
    a=(ww+.03,.035,hh+.03) if axis=='y' else(.035,ww+.03,hh+.03);b=(ww,.045,hh) if axis=='y' else(.045,ww,hh)
    box(x,y,z-.015,*a,frame,0);box(x,y,z,*b,m,0)
    c=(.012,.052,hh) if axis=='y' else(.052,.012,hh);box(x,y,z,*c,frame,0)
    s_=(ww+.07,.07,.018) if axis=='y' else(.07,ww+.07,.018);box(x,y,z-.035,*s_,stone,0)
def apt(x,y,z,w_,d,fl,cols,body,fh=.34,balc=False,base=None):
    H=fl*fh+.12;box(x,y,z,w_,d,H,body,.008)
    if base:box(x,y,z,w_+.03,d+.03,fh*.95,base,.008)
    for f in range(fl):
        zz=z+f*fh+.11
        for c in range(cols):
            cx=x-w_/2+(c+.5)*w_/cols
            if f==0 and c==cols//2:
                box(cx,y-d/2,z,.17,.05,.27,door,.004);box(cx,y-d/2-.08,z+.29,.3,.2,.018,metal,.003);continue
            bw=w_/cols*.5;window(cx,y-d/2,zz,bw,fh*.58,'y')
            if balc and f>0 and c%2==0:
                box(cx,y-d/2-.09,zz-.05,bw+.13,.18,.022,stone,.003);box(cx,y-d/2-.175,zz+.085,bw+.13,.01,.012,metal,0)
                for q in range(9):box(cx-(bw+.12)/2+q*(bw+.12)/8,y-d/2-.175,zz-.03,.007,.007,.12,metal,0)
        for c in range(max(2,int(d/.36))):
            n=max(2,int(d/.36));cy=y-d/2+(c+.5)*d/n
            for sx in(-1,1):window(x+sx*w_/2,cy,zz,d/n*.5,fh*.58,'x')
    box(x,y,z+H,w_+.07,d+.07,.05,stone,.006);box(x,y,z+H+.05,w_-.02,d-.02,.03,roof,0);box(x+w_*.2,y+.05,z+H+.05,.24,.22,.17,metal,.01);box(x-w_*.22,y+.1,z+H+.05,.17,.17,.11,stone,.01)
def house(x,y,z,w_,d,hh,body,rc,ch=True):
    box(x,y,z,w_,d,hh,body,.006);o=.07;rh=w_*.42
    v=[(-w_/2-o,-d/2-o,0),(w_/2+o,-d/2-o,0),(0,-d/2-o,rh),(-w_/2-o,d/2+o,0),(w_/2+o,d/2+o,0),(0,d/2+o,rh)]
    me=bpy.data.meshes.new('r');me.from_pydata(v,[],[(0,3,5,2),(1,2,5,4)]);ob=bpy.data.objects.new('r',me);bpy.context.collection.objects.link(ob);ob.location=(x,y,z+hh-.02);me.materials.append(rc);q=ob.modifiers.new('s','SOLIDIFY');q.thickness=.035
    me=bpy.data.meshes.new('g');me.from_pydata([(-w_/2,-d/2,0),(w_/2,-d/2,0),(0,-d/2,rh*.86),(-w_/2,d/2,0),(w_/2,d/2,0),(0,d/2,rh*.86)],[],[(0,1,2),(4,3,5)]);ob=bpy.data.objects.new('g',me);bpy.context.collection.objects.link(ob);ob.location=(x,y,z+hh);me.materials.append(body)
    box(x-w_*.22,y-d/2,z,.14,.05,.25,door,.004);box(x-w_*.22,y-d/2-.08,z-.0,.22,.16,.03,stone,.004)
    window(x+w_*.2,y-d/2,z+.12,.2,.17,'y');window(x,y-d/2,z+hh+.03,.15,.15,'y')
    if hh>.5:window(x-w_*.22,y-d/2,z+.38,.16,.16,'y');window(x+w_*.2,y-d/2,z+.38,.2,.16,'y')
    for sx in(-1,1):
        for cy in(-.2,.2):window(x+sx*w_/2,y+cy*d,z+.13,.17,.17,'x')
    if ch:box(x+w_*.25,y+d*.2,z+hh,.1,.1,rh*.95,rb,.004)
leaf=[mat('leaf','#40593F',.9,bump=(25,.8)),mat('leaf2','#56693F',.9,bump=(25,.8))]
def tree(x,y,z,s_):
    cyl(x,y,z,.018*s_,.3*s_,wood,v=10)
    m=random.choice(leaf)
    for i in range(22):
        a=random.random()*6.28;q=random.random()**.5*.12*s_
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=random.uniform(.05,.085)*s_,location=(x+q*math.cos(a),y+q*math.sin(a),z+(.27+random.uniform(0,.3)*(1-q/s_*3))*s_));o=bpy.context.object;o.data.materials.append(m)
        for vv in o.data.vertices:vv.co*=1+random.uniform(-.13,.13)
def lamp(x,y,z):
    cyl(x,y,z,.008,.36,metal,v=10);bpy.ops.mesh.primitive_uv_sphere_add(radius=.026,location=(x,y,z+.38));bpy.context.object.data.materials.append(mat('bulb','#FFD79A',.4,emit=14))
# the book
W,D=3.5,4.3
pagemesh(1,W,D,HERE+'/pageR.png');pagemesh(-1,W,D,HERE+'/pageL.png')
cv=mat('cover','#14243D',.55,bump=(180,.25));box(0,0,-.09,2*W+.24,D+.24,.085,cv,.03,seg=4)
for k in range(9):box(0,0,.012+k*.026,2*W+.02+(k%2)*.012,D+.012*(k%3),.004,mat('leafedge','#D9CDB8',.9),0)
g=lambda x:.34*(1-math.exp(-abs(x)/W*20))*(1-.22*abs(x)/W)+.025
apt(.95,.95,g(.95),1.25,.95,7,4,stucco,balc=True,base=navy)
apt(2.35,1.05,g(2.35),1.15,.9,4,3,rb,balc=False,base=stone)
apt(-.95,1.15,g(-.95),1.15,.85,5,4,rb2,balc=True,base=rb)
apt(-2.25,1.2,g(-2.25),.95,.8,3,3,navy,base=stone)
house(-2.35,-.1,g(2.35),.72,.72,.6,stucco,roof);house(-1.35,-.05,g(1.35),.66,.7,.36,rb,roof)
house(2.75,-.2,g(2.75),.72,.74,.6,rb2,roof);house(1.8,-.2,g(1.8),.62,.66,.36,stucco,roof)
for x,y,q in[(-2.95,.35,1.1),(-1.85,.42,.9),(-.62,.1,1),(.45,.12,1.05),(1.28,-.05,.95),(2.27,.1,.85),(3.2,.4,1.15),(3.2,-.55,.85),(-2.95,-.5,.9),(-.72,-.4,.75),(1.72,1.25,1.2),(-1.62,1.2,1.1)]:tree(x,y,g(x),q)
for x in(-2.75,-1.85,-.85,.8,1.45,2.3,3.15):lamp(x,-.78,g(x)-.01)
# apricot sun and desk
def disc(x,y,z,r):
    bpy.ops.mesh.primitive_circle_add(vertices=128,radius=r,fill_type='NGON',location=(x,y,z),rotation=(math.pi/2,0,0));o=bpy.context.object;m=bpy.data.materials.new('sun');m.use_nodes=True;n=m.node_tree;n.nodes.clear();em=n.nodes.new('ShaderNodeEmission');em.inputs[0].default_value=hexc('#FF9A45');em.inputs[1].default_value=1.9;ou=n.nodes.new('ShaderNodeOutputMaterial');n.links.new(em.outputs[0],ou.inputs[0]);o.data.materials.append(m);o.visible_shadow=False
disc(2.3 if view=='wide' else .3,9,1.2 if view=='wide' else 2.6,2.4 if view=='wide' else 2.75)
box(0,2,-.24,60,26,.15,mat('desk','#22314C',.28,coat=.2),0)
area((4.5,6,4.2),(0,0,.6),2.2,900,'#FF9A50');area((-6,-6,6),(0,0,.8),5,520,'#A9C2EE');area((5,-6,3.2),(1,0,.8),3,260,'#FFD2A6')
if view=='wide':cam((-1.9,-11.6,3.7),(.05,.3,1.0),39,(-.2,0.04))
else:cam((-1.7,-10.5,4.0),(.1,.3,1.0),36,(0,.10))
S.render.image_settings.file_format='PNG';S.render.filepath=os.path.abspath(out);bpy.ops.render.render(write_still=True)
