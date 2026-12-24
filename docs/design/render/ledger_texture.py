from PIL import Image,ImageDraw,ImageFont
import random
random.seed(4);W,H=2400,3200
f=lambda s,w=500:(lambda t:(t.set_variation_by_axes([w]),t)[1])(ImageFont.truetype('PublicSans.ttf',s))
def page(n,title,cols,rows):
    im=Image.new('RGB',(W,H),(250,246,238));d=ImageDraw.Draw(im)
    d.text((150,130),title,font=f(84,700),fill=(20,36,61));d.text((150,250),'Sample trust account',font=f(46),fill=(90,100,120))
    for i in range(44):d.line((110,400+i*62,W-110,400+i*62),fill=(176,196,220),width=3)
    for x in (430,1330,1690,2040):d.line((x,360,x,H-120),fill=(232,170,130),width=4)
    for i,c in enumerate(['Date','Entry','In','Out','Balance']):d.text(([150,460,1370,1730,2070][i],340),c,font=f(40,700),fill=(20,36,61))
    b=96104.75
    for i in range(42):
        a=round(random.uniform(180,2400),2);inn=random.random()<.55;b+=a if inn else -a;y=408+i*62
        r=random.choice(rows)+f' {random.randint(1,24)}{random.choice("ABCD")}'
        ink=(38,54,84)
        d.text((150,y),f'{n:02d}/{1+i*28//42:02d}',font=f(38),fill=ink);d.text((460,y),r,font=f(38),fill=ink)
        d.text((1670 if inn else 2020,y),f'{a:,.2f}',font=f(38),fill=ink,anchor='ra');d.text((W-120,y),f'{b:,.2f}',font=f(38,600),fill=ink,anchor='ra')
    return im
page(11,'Owner ledger',5,['Rent, unit','Management fee, unit','Plumbing repair, unit','Owner draw, unit','Late fee, unit']).save('pageL.png')
page(11,'Security deposits',5,['Deposit held, unit','Deposit returned, unit','Deposit transfer, unit']).save('pageR.png')
