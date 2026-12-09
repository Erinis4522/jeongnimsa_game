import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'art-review'))
import comfy_batch as batch

batch.ROOT = Path(__file__).resolve().parent / 'raw'
batch.ROOT.mkdir(exist_ok=True)
batch.LEDGER = batch.ROOT / 'jobs.json'
batch.PROMPTS = batch.ROOT / 'prompts.json'
batch.CLIENT = 'jeongnimsa-painted-art-20261209-v1'
STYLE = ('masterpiece, best quality, very aesthetic, beautifully hand-painted storybook game illustration, '
         'soft warm light, subtle brush texture, rich natural colors, appealing readable silhouettes, '
         'coherent scene perspective, thin colored contours, polished 2D game art, no text, no UI. ')
batch.STYLE = STYLE
batch.NEGATIVE = ('worst quality, low quality, flat vector, clipart, geometric shapes, thick black outlines, '
                  'photograph, photorealistic, 3d render, text, letters, numbers, watermark, logo, border, '
                  'frame, comparison image, collage, human, people, duplicate animal, scary, horror')
PLACE = ('A square garden scene at Jeongnimsa temple site in Buyeo, Korea. One slender pale granite '
         'Korean stone pagoda in the background, five clearly distinct stacked stone roofs which get '
         'smaller toward the top, low square pedestal, not a wooden building. Soft grass, a sand path '
         'and framing trees. Complete coherent illustration with all little props painted into the '
         'environment, medium complexity with separate readable objects, not stickers pasted on a '
         'background. There are at least five large well-separated objects or distinctive details '
         'suitable for a spot-the-difference game. ')
THEMES = {
 'animal_friends': 'Sunny spring garden. Include a seated orange cat with a red scarf, a white rabbit '
 'with two upright ears, a wicker basket with red apples, one blue bird perched on a branch and one '
 'orange butterfly. Scatter a few coherent flowers, stones and grass tufts near the edges. ',
 'colorful_festival': 'A cheerful Korean village festival in a temple garden, warm golden afternoon. '
 'Include triangular coral and yellow bunting across the upper edge, one large round red drum on '
 'the lower left, one flower pot with three flowers, a diamond kite tied near the right tree, a '
 'woven picnic basket, and a string of round decorative lanterns. No people. ',
 'moonlight': 'A magical but welcoming moonlit temple garden, pale teal grass, soft indigo trees '
 'and warm glowing lanterns. Include a crescent moon, an owl on a branch, a large pink lotus lantern '
 'on a low stone ledge, one hanging golden paper lantern, and a small stone lantern. Bright readable '
 'objects, varied shapes, gentle night atmosphere, no people. '
}
LAYOUTS = [
 'Wide courtyard view, pagoda upper middle, tree trunk on left, key props along both sides and the lower foreground. ',
 'A garden path curving from lower left to upper right, pagoda in the upper right, props grouped separately on both sides of the path, leafy tree on right. ',
 'View past a low weathered stone wall, pagoda toward upper left, flowering shrubs on right, distinct props along the wall and the lower garden. '
]
batch.JOBS = []
for ti,(theme,desc) in enumerate(THEMES.items()):
 for n,layout in enumerate(LAYOUTS,1):
  batch.JOBS.append({'id':f'{theme}_{n}_raw','slot':f'painted/{theme}_{n}_a',
   'seed':26121000+ti*10+n,'w':1024,'h':1024,
   'prompt':STYLE+PLACE+desc+layout+'Square complete scene, objects large enough to recognize in a small game panel.'})

for ti,theme in enumerate(THEMES):
 desc={'animal_friends':'warm gray fur and a small sage-green neckerchief',
 'colorful_festival':'soft gray fur and a little coral festival hat',
 'moonlight':'cream fur and a tiny blue neckerchief with one star ornament'}[theme]
 batch.JOBS.append({'id':f'mouse_{theme}_raw','slot':f'mice/mouse_{theme}_idle','seed':26121100+ti,'w':768,'h':768,
 'prompt':STYLE+'One adorable friendly chubby mouse game character with '+desc+'. Front-facing, '
 'round ears, small dark eyes, soft tiny paws held near its chest, visible complete body and feet, '
 'clear compact silhouette, centered isolated character, generous clean white background, no ground '
 'plane or cast shadow, no other objects, designed as a game sprite.'})
batch.JOBS += [
 {'id':'pagoda_raw','slot':'tower/master','seed':26121201,'w':768,'h':1024,
 'prompt':STYLE+'One complete Jeongnimsa five-story Korean stone pagoda, FRONT ELEVATION, perfectly '
 'centered and symmetrical, pale warm granite blocks, EXACTLY FIVE stone roof tiers decreasing '
 'gradually in width toward the top, low rectangular stone pedestal, a tall first-storey body '
 'and four short upper-storey bodies, delicate gently upturned thin stone eaves, no wooden parts, '
 'no red roof. Entire pagoda visible with clean white background, no environment, no plants, '
 'no cast shadow, game building asset.'},
 {'id':'hall_raw','slot':'mice/hall_master','seed':26121202,'w':1280,'h':672,
 'prompt':STYLE+'One long single-storey traditional Korean temple hall in FRONT ELEVATION, wide '
 'horizontal low gray tiled roof with gently curved eaves, warm muted wooden columns and cream '
 'walls, FOUR clearly separated open rectangular dark doorways arranged symmetrically, two doors '
 'on the left and two doors on the right with a broad solid central wall section, low stone '
 'foundation. Full building visible, isolated on clean white background, no people, no props, '
 'no vegetation, no ground, no cast shadow. Detailed painted architectural game asset.'}
]
original_graph=batch.graph
def art_graph(job):
 g=original_graph(job)
 g['1']['inputs']['unet_name']='NovaAnimeAMV70.safetensors'
 g['6']['inputs'].update(width=job['w'],height=job['h'])
 g['9']['inputs'].update(width=job['w'],height=job['h'])
 g['10']['inputs']['filename_prefix']='jeongnimsa_painted_20261209/'+job['id']
 return g
batch.graph=art_graph
if __name__=='__main__':
 batch.submit() if sys.argv[1]=='submit' else batch.collect()
