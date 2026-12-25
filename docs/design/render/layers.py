"""Renders the hero scene in pieces for the homepage motion: the empty ledger, the ledger with every shadow, and each
building, tree and lamp alone on a clear background, plus where each one stands. Uses the same scene as hero.py.
python layers.py OUTDIR WIDTH HEIGHT SAMPLES wide|tall [PART/PARTS]"""
import sys,os,json,bpy
from bpy_extras.object_utils import world_to_camera_view
HERE=os.path.dirname(os.path.abspath(__file__));dest=sys.argv[1];os.makedirs(dest,exist_ok=True)
part,parts=map(int,(sys.argv[6] if len(sys.argv)>6 else '0/1').split('/'))
things=[];wins=[]
def tag(kind,fn,base):
    def run(*a,**k):
        before=set(bpy.data.objects);n=len(wins);fn(*a,**k)
        things.append(dict(kind=kind,obs=[o for o in bpy.data.objects if o not in before],base=base(*a),wins=wins[n:],y=a[1]))
    return run
def rect(x,y,z,w,d,*_):return[(x-w/2,y-d/2,z),(x+w/2,y-d/2,z),(x+w/2,y+d/2,z),(x-w/2,y+d/2,z)]
def wrap(g):
    old=g['window']
    def window(x,y,z,ww,hh,axis):
        old(x,y,z,ww,hh,axis);pane=g['bpy'].context.collection.objects[-3]
        if pane.data.materials[0].name.startswith('lit'):
            side=0 if axis=='y' else (1 if x>g['_cx'] else -1)
            e=.028;wins.append((side,[(x+a*ww/2,y-e,z+b*hh) if axis=='y' else(x+side*e,y+a*ww/2,z+b*hh) for a,b in((-1,0),(1,0),(1,1),(-1,1))]))
    g['window']=window
    for n in('apt','house'):
        def centre(fn):
            def run(x,*a,**k):g['_cx']=x;fn(x,*a,**k)
            return run
        g[n]=tag(n,centre(g[n]),rect)
    g['tree']=tag('tree',g['tree'],lambda x,y,z,s:[(x,y,z)]);g['lamp']=tag('lamp',g['lamp'],lambda x,y,z:[(x,y,z)])
src=open(HERE+'/hero.py').read().split("S.render.image_settings")[0].replace('# the book','wrap(globals())')
argv=sys.argv;sys.argv=['hero.py','-',argv[2],argv[3],argv[4],argv[5]];exec(src);sys.argv=argv
C=S.camera;W_,H_=S.render.resolution_x,S.render.resolution_y;bpy.context.view_layer.update()
def px(p):q=world_to_camera_view(S,C,Vector(p));return[round(q.x*W_,1),round((1-q.y)*H_,1)]
things.sort(key=lambda t:-t['y'])
cx=C.location.x
info=[]
for i,t in enumerate(things):
    pts=[px(o.matrix_world@v.co) for o in t['obs'] if o.type=='MESH' for v in o.data.vertices]
    x0,x1=min(p[0] for p in pts)-3,max(p[0] for p in pts)+3;y0,y1=min(p[1] for p in pts)-3,max(p[1] for p in pts)+3
    t['box']=[max(0,int(x0)),max(0,int(y0)),min(W_,int(x1)+1),min(H_,int(y1)+1)]
    w=[[px(p) for p in q] for s,q in t['wins'] if s==0 or (cx-q[0][0])*s>0]
    info.append(dict(kind=t['kind'],box=t['box'],base=[px(p) for p in t['base']],wins=w,depth=round((C.matrix_world.inverted()@Vector(t['base'][0])).z*-1,2)))
far=[px((x,15,-.09)) for x in(-10,10)]
json.dump(dict(w=W_,h=H_,far=far,things=info),open(dest+'/scene.json','w'))
S.render.image_settings.file_format='PNG'
def shot(name,box=None):
    r=S.render;r.use_border=r.use_crop_to_border=bool(box)
    if box:r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=box[0]/W_,box[2]/W_,1-box[3]/H_,1-box[1]/H_
    r.filepath=os.path.abspath(f'{dest}/{name}.png');bpy.ops.render.render(write_still=True)
every=[o for t in things for o in t['obs']]
jobs=['empty','ledger']+list(range(len(things)))
for n,j in enumerate(jobs):
    if n%parts!=part:continue
    for o in bpy.data.objects:
        if o.type!='MESH':continue
        mine=o in every;o.hide_render=mine and j=='empty'
        o.visible_camera=not mine if isinstance(j,str) else o in things[j]['obs']
    S.render.film_transparent=not isinstance(j,str)
    S.render.image_settings.color_mode='RGB' if isinstance(j,str) else 'RGBA'
    if isinstance(j,int) and (things[j]['box'][2]<=things[j]['box'][0] or things[j]['box'][3]<=things[j]['box'][1]):continue
    shot(str(j),None if isinstance(j,str) else things[j]['box'])
