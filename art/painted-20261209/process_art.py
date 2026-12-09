"""ComfyUI-only raster processing; Pillow is used for dimensions/analysis, never editing."""
import json, pathlib, urllib.request, urllib.parse, uuid, sys
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / 'assets'
API = 'http://127.0.0.1:8188'
LEDGER = ROOT / 'processing-jobs.json'

def request(path, data=None):
    payload = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(API + path, data=payload, headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req, timeout=40) as r: return json.load(r)

def upload(path):
    path=pathlib.Path(path); boundary='art'+uuid.uuid4().hex
    name='jn_'+uuid.uuid4().hex+path.suffix
    body=(f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="{name}"\r\nContent-Type: image/png\r\n\r\n').encode()+path.read_bytes()+f'\r\n--{boundary}--\r\n'.encode()
    req=urllib.request.Request(API+'/upload/image', data=body, headers={'Content-Type':'multipart/form-data; boundary='+boundary})
    with urllib.request.urlopen(req,timeout=40) as r: info=json.load(r)
    return (info.get('subfolder','')+'/' if info.get('subfolder') else '')+info['name']

def edited(id):
    import re
    p=ROOT/(id+'.json')
    if p.exists(): rec=json.loads(p.read_text(encoding='utf-8'))
    else: rec=next(x for x in json.loads((ROOT/'gpt-edits.json').read_text(encoding='utf-8')) if x['id']==id)
    return pathlib.Path(re.search(r' as (.+?\.png) by default',rec['hint']).group(1))

class Graph:
    def __init__(self): self.g={}; self.outputs={}
    def node(self,kind,**inputs):
        k=str(len(self.g)+1); self.g[k]={'class_type':kind,'inputs':inputs}; return [k,0]
    def load(self,path): return self.node('LoadImage',image=upload(path))
    def rgba(self,path):
        im=self.load(path); return self.node('JoinImageWithAlpha',image=im,alpha=[im[0],1])
    def save(self,ref,slot):
        n=self.node('SaveImage',images=ref,filename_prefix='jeongnimsa_ready/'+slot); self.outputs[n[0]]=slot
    def scale(self,im,w,h): return self.node('ImageScale',image=im,upscale_method='lanczos',width=w,height=h,crop='disabled')
    def crop(self,im,x,y,w,h): return self.node('ImageCrop',image=im,x=x,y=y,width=w,height=h)
    def alpha_scale(self,im,w,h):
        # ImageScale handles RGBA channels.
        return self.scale(im,w,h)
    def fit(self,im,sw,sh,w,h):
        s=min(w/sw,h/sh); dw,dh=round(sw*s),round(sh*s)
        im=self.scale(im,dw,dh)
        zero=self.node('SolidMask',value=0.0,width=w,height=h)
        rgb=self.node('MaskToImage',mask=zero)
        one=self.node('SolidMask',value=1.0,width=w,height=h)
        canvas=self.node('JoinImageWithAlpha',image=rgb,alpha=one)
        return self.node('ImageCompositeMasked',destination=canvas,source=im,x=(w-dw)//2,y=(h-dh)//2,resize_source=False)
    def paste(self,dest,path,x,y,w,h):
        src=self.scale(self.rgba(path),w,h)
        split=self.node('SplitImageWithAlpha',image=src)
        opacity=self.node('InvertMask',mask=[split[0],1])
        return self.node('ImageCompositeMasked',destination=dest,source=split,x=x,y=y,resize_source=False,mask=opacity)

def submit(id,g):
    records=json.loads(LEDGER.read_text()) if LEDGER.exists() else []
    if any(r['id']==id for r in records): return
    (ROOT/'workflows').mkdir(exist_ok=True)
    (ROOT/'workflows'/(id+'.json')).write_text(json.dumps(g.g,indent=2),encoding='utf-8')
    res=request('/prompt',{'prompt':g.g,'client_id':'jeongnimsa-production-v1'})
    if res.get('error') or res.get('node_errors'): raise RuntimeError(res)
    records.append({'id':id,'prompt_id':res['prompt_id'],'outputs':g.outputs,'status':'queued'})
    LEDGER.write_text(json.dumps(records,indent=2),encoding='utf-8')
    print(id, res['prompt_id'],flush=True)

def scenes():
    regions=json.loads((ROOT/'scene-regions.json').read_text(encoding='utf-8'))
    records=json.loads(LEDGER.read_text()) if LEDGER.exists() else []
    for id,boxes in regions.items():
        if any(r['id']==id for r in records): continue
        g=Graph(); a=g.scale(g.load(edited(id+'_a_fixed' if id.startswith('moonlight') else id+'_a')),1200,1200)
        b=g.scale(g.load(edited(id+'_b')),1200,1200)
        mask=g.node('SolidMask',value=0.0,width=1200,height=1200)
        for label,x,y,w,h in boxes:
            tile=g.node('SolidMask',value=1.0,width=w*2,height=h*2)
            tile=g.node('FeatherMask',mask=tile,left=12,top=12,right=12,bottom=12)
            mask=g.node('MaskComposite',destination=mask,source=tile,x=x*2,y=y*2,operation='add')
        b=g.node('ImageCompositeMasked',destination=a,source=b,x=0,y=0,resize_source=False,mask=mask)
        g.save(a,'painted/'+id+'_a'); g.save(b,'painted/'+id+'_b')
        submit(id,g)

def sprites():
    for theme in ['animal_friends','colorful_festival','moonlight']:
        path=edited('mouse_'+theme+'_sheet'); w,h=Image.open(path).size
        g=Graph(); loaded=g.load(path)
        # LoadImage and JoinImageWithAlpha both use inverse-opacity masks.
        full=g.node('JoinImageWithAlpha',image=loaded,alpha=[loaded[0],1])
        for i,state in enumerate(['idle','caught']):
            im=g.crop(full,i*(w//2),0,w//2,h)
            im=g.scale(im,512,512); g.save(im,'mice/mouse_'+theme+'_'+state)
        submit('sprites_'+theme,g)

def objects():
    g=Graph(); path=edited('pagoda_cutout_fixed'); full=g.rgba(path)
    alpha=Image.open(path).getchannel('A')
    # Read the alpha bounds of each floor; crop/scale operations themselves run in ComfyUI.
    bands=[('base',1320,1474,640,140),('floor_1',985,1320,600,240),
           ('floor_2',768,985,540,148),('floor_3',565,768,480,136),
           ('floor_4',384,565,420,124),('floor_5',96,384,370,156)]
    for name,y,end,w,h in bands:
        xs=[x for row in range(y,end) for x in range(alpha.width) if alpha.getpixel((x,row))>128]
        left=max(0,min(xs)-2); right=min(alpha.width,max(xs)+3)
        tile=g.crop(full,left,y,right-left,end-y)
        g.save(g.scale(tile,w,h),'tower/'+name)
    submit('pagoda_parts',g)
    g=Graph(); hall=g.rgba(edited('hall_cutout_fixed'))
    for theme in ['animal_friends','colorful_festival','moonlight']:
        g.save(g.scale(hall,1600,840),'mice/hall_'+theme)
    submit('hall_building',g)
    g=Graph(); path=edited('motifs_cutout'); w,h=Image.open(path).size; full=g.rgba(path)
    slots=[('effect/success',400,400),('effect/fail',400,400),('screen/result',640,640),
           ('tower/deco_animal_friends',640,400),('tower/deco_colorful_festival',640,400),('tower/deco_moonlight',640,400)]
    for i,(slot,tw,th) in enumerate(slots):
        tile=g.crop(full,(i%3)*(w//3),(i//3)*(h//2),w//3,h//2)
        g.save(g.fit(tile,w//3,h//2,tw,th),slot)
        if i==2: g.save(g.fit(tile,w//3,h//2,800,600),'effect/complete')
    submit('motifs',g)
    g=Graph()
    for theme in ['animal_friends','colorful_festival','moonlight']:
        im=g.rgba(OUT/('mice/mouse_'+theme+'_idle.png'))
        g.save(g.fit(im,512,512,400,480),'guide/'+theme)
    submit('guides',g)

def covers():
    live=pathlib.Path(r'C:\Users\ksb\Desktop\jeongnimsa_game\web\assets')
    def background(g,theme,w,h): return g.scale(g.load(live/('background/'+theme+'.png')),w,h)
    dims=[(640,140),(600,240),(540,148),(480,136),(420,124),(370,156)]
    def pagoda(g,bg,cx,bottom,scale,levels=5):
        for n,(w,h) in enumerate(dims[:levels+1]):
            w,h=round(w*scale),round(h*scale); bottom-=h
            bg=g.paste(bg,OUT/('tower/'+('floor_'+str(n) if n else 'base')+'.png'),round(cx-w/2),round(bottom),w,h)
        return bg
    g=Graph(); bg=background(g,'animal_friends',1920,1080)
    bg=pagoda(g,bg,1420,1040,.92); g.save(bg,'screen/start'); submit('start_cover',g)
    g=Graph()
    for theme in ['animal_friends','colorful_festival','moonlight']:
        im=g.load(OUT/('painted/'+theme+'_1_a.png'))
        im=g.node('ImageScale',image=im,upscale_method='lanczos',width=640,height=480,crop='center')
        g.save(im,'option/theme_'+theme)
    bg=background(g,'animal_friends',640,480)
    mice=g.paste(bg,OUT/'mice/hall_animal_friends.png',0,82,640,336)
    mice=g.paste(mice,OUT/'mice/mouse_animal_friends_idle.png',34,180,210,210)
    mice=g.paste(mice,OUT/'mice/mouse_colorful_festival_caught.png',410,250,210,210)
    g.save(mice,'option/gameType_mice')
    tower=pagoda(g,bg,300,465,.48,3)
    tower=g.paste(tower,OUT/'tower/floor_4.png',370,60,202,60)
    g.save(tower,'option/gameType_tower')
    a=g.scale(g.load(OUT/'painted/animal_friends_1_a.png'),316,316)
    b=g.scale(g.load(OUT/'painted/animal_friends_1_b.png'),316,316)
    split=g.node('ImageCompositeMasked',destination=bg,source=a,x=0,y=82,resize_source=False)
    split=g.node('ImageCompositeMasked',destination=split,source=b,x=324,y=82,resize_source=False)
    g.save(split,'option/gameType_spot_difference'); submit('option_covers',g)

def collect():
    records=json.loads(LEDGER.read_text()) if LEDGER.exists() else []
    for rec in records:
        if rec['status']=='downloaded': continue
        hist=request('/history/'+rec['prompt_id']).get(rec['prompt_id'])
        if not hist: print(rec['id'],'pending'); continue
        if hist.get('status',{}).get('status_str')=='error': raise RuntimeError(hist['status'])
        for node,slot in rec['outputs'].items():
            info=hist['outputs'][node]['images'][0]
            q=urllib.parse.urlencode({k:info[k] for k in ['filename','subfolder','type']})
            out=OUT/(slot+'.png');out.parent.mkdir(parents=True,exist_ok=True)
            with urllib.request.urlopen(API+'/view?'+q,timeout=40) as r: out.write_bytes(r.read())
        rec['status']='downloaded';print(rec['id'],'downloaded',flush=True)
        LEDGER.write_text(json.dumps(records,indent=2),encoding='utf-8')

if __name__=='__main__': globals()[sys.argv[1]]()
