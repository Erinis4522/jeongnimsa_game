import pathlib,json
import numpy as np
from PIL import Image
R=pathlib.Path(__file__).resolve().parent
regions=json.loads((R/'scene-regions.json').read_text(encoding='utf-8'))
report=[]
for id,boxes in regions.items():
    a=np.array(Image.open(R/('assets/painted/'+id+'_a.png')).convert('RGB'))
    b=np.array(Image.open(R/('assets/painted/'+id+'_b.png')).convert('RGB'))
    assert a.shape==b.shape==(1200,1200,3)
    mask=np.zeros((1200,1200),dtype=bool); counts=[]
    delta=np.max(np.abs(a.astype(int)-b.astype(int)),axis=2)
    for label,x,y,w,h in boxes:
        assert 0<=x<x+w<=600 and 0<=y<y+h<=600
        mask[y*2:(y+h)*2,x*2:(x+w)*2]=True
        n=int(np.count_nonzero(delta[y*2:(y+h)*2,x*2:(x+w)*2]>24))
        assert n>150,(id,label,n)
        counts.append({'label':label,'visiblyChangedPixels':n})
    outside=int(np.count_nonzero(delta[~mask]))
    assert outside==0,(id,outside)
    report.append({'scene':id,'outsideChangedPixels':outside,'regions':counts})
alpha_files=[]
for group in ['mice','tower','guide','effect']:
    for p in (R/'assets'/group).glob('*.png'):
        im=Image.open(p);assert im.mode=='RGBA',(p,im.mode)
        alpha=np.array(im.getchannel('A'));assert np.count_nonzero(alpha==0)>100,(p,'no transparency')
        assert np.count_nonzero(alpha>128)>100,(p,'empty')
        alpha_files.append(str(p.relative_to(R/'assets')))
result={'status':'passed','scenes':report,'transparentAssets':len(alpha_files),'note':'Pixel analysis only; all raster edits and composites ran in ComfyUI/GPT.'}
(R/'pixel-checks.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'status':'passed','scenes':len(report),'outsideChangedPixels':0,'transparentAssets':len(alpha_files)}))
