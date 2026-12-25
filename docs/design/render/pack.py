"""Packs the pieces from layers.py for the website: python pack.py RENDERDIR wide|tall ../../../public/img/scene [SCALE]"""
import sys,json,os;from PIL import Image
src,view,out=sys.argv[1:4];k=float(sys.argv[4]) if len(sys.argv)>4 else 1;os.makedirs(out,exist_ok=True)
s=json.load(open(src+'/scene.json'));W,H=round(s['w']*k),round(s['h']*k)
for n in('empty','ledger'):Image.open(f'{src}/{n}.png').convert('RGB').resize((W,H),Image.LANCZOS).save(f'{out}/{view}-{n}.webp',quality=80,method=6)
r=lambda p:[round(p[0]*k,1),round(p[1]*k,1)];things=[];pics=[]
for i,t in enumerate(s['things']):
    f=f'{src}/{i}.png'
    if not os.path.exists(f):continue
    im=Image.open(f).convert('RGBA');b=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox()
    if not b:continue
    im=im.crop(b).resize((max(1,round((b[2]-b[0])*k)),max(1,round((b[3]-b[1])*k))),Image.LANCZOS)
    pics.append(im);things.append(dict(grow=int(t['kind'] in('tree','lamp')),at=r((t['box'][0]+b[0],t['box'][1]+b[1])),size=list(im.size),base=[r(p) for p in t['base']],wins=[[r(p) for p in q] for q in t['wins']]))
wide=max(2048,max(p.width for p in pics)+4);x=y=row=0;spots={}
for i in sorted(range(len(pics)),key=lambda i:-pics[i].height):
    p=pics[i]
    if x+p.width+2>wide:x=0;y+=row+2;row=0
    spots[i]=(x,y);x+=p.width+2;row=max(row,p.height)
a=Image.new('RGBA',(wide,y+row))
for i,p in enumerate(pics):a.paste(p,spots[i]);things[i]['from']=list(spots[i])
a.save(f'{out}/{view}-parts.webp',quality=82,alpha_quality=90,method=6)
json.dump(dict(w=W,h=H,far=[r(p) for p in s['far']],things=things),open(f'{out}/{view}.json','w'),separators=(',',':'))
print(view,a.size,len(things),{f:os.path.getsize(f'{out}/{f}')//1024 for f in os.listdir(out) if f.startswith(view)})
