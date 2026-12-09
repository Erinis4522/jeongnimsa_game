import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import comfy_batch as batch

batch.LEDGER = batch.ROOT / 'jobs-v2.json'
batch.PROMPTS = batch.ROOT / 'prompts-v2.json'
batch.CLIENT += '-v2'
style = ('masterpiece, best quality, very aesthetic, scenery, no humans, a richly hand-painted 2D '
         'game environment background, delicate visible painterly brushwork, beautiful soft natural '
         'light, atmospheric depth, sophisticated colors, lush but restrained landscape painting, '
         'traditional Korean garden atmosphere. ')
layout = ('A wide landscape shot looking slightly down onto a broad empty lawn. The distant tree '
          'line and sky occupy only the top quarter. Most of the picture is a large softly shaded '
          'open grassy foreground with delicate natural texture. Soft leafy trees frame only the far '
          'left and far right edges. The middle of the lawn is open, level and easy to read. No '
          'buildings, no pagodas, no statues, no characters, no people, no grid lines, no playing '
          'court, no geometric shapes, no text, no interface. ')
batch.JOBS = [
  {'id':'animal-friends-v2','slot':'background/animal_friends','seed':26120912,
   'prompt':style+layout+'A fresh spring morning in a peaceful garden in Buyeo, dappled sunlight, '
   'sage green grass, warm ivory highlights, soft sky blue, a few tiny white flowers only at the '
   'bottom corners. Gentle welcoming storybook atmosphere, beautifully painted tree canopies.'},
  {'id':'colorful-festival-v2','slot':'background/colorful_festival','seed':26120913,
   'prompt':style+layout+'Warm honey-gold afternoon sunlight in a garden prepared for a local '
   'festival, a few small pastel coral and gold fabric flags hanging between trees only along '
   'the top edge, tiny flowers at the outer corners, softly glowing green lawn and golden leaves.'},
  {'id':'moonlight-v2','slot':'background/moonlight','seed':26120914,
   'prompt':style+layout+'A softly luminous moonlit garden, pale teal grass in silvery moonlight, '
   'deep desaturated blue treetops at the edges, a small warm moon high in the sky, a handful '
   'of warm firefly glows near the trees, magical and peaceful, keep the foreground bright.'}
]
batch.NEGATIVE = ('worst quality, low quality, flat vector, clipart, icon, infographic, corporate '
                  'illustration, geometric shapes, solid color blocks, thick outlines, heavy black '
                  'lines, 3d, photograph, text, letters, numbers, watermark, logo, frame, border, '
                  'person, human, people, characters, animal, building, pagoda, statue, court, grid')
original_graph = batch.graph
def refined_graph(job):
    graph = original_graph(job)
    graph['1']['inputs']['unet_name'] = 'NovaAnimeAMV70.safetensors'
    return graph
batch.graph = refined_graph

if __name__ == '__main__':
    import sys
    if sys.argv[1] == 'submit':
        batch.submit()
    else:
        batch.collect()
