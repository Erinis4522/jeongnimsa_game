import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import produce_raw
b=produce_raw.batch
b.JOBS=[{'id':'motifs_raw','slot':'effect/motifs','seed':26121401,'w':1536,'h':1024,
 'prompt':produce_raw.STYLE+'Game art objects on a pure white background, SIX separate objects arranged neatly in three columns and two rows, each object has ample empty space. Top left: a golden five-point star with little glints. Top center: a little soft gray puff of cloud. Top right: a shiny gold award medal with a green laurel wreath and coral ribbon. Bottom left: a clump of green grass with white daisies and smooth stones. Bottom center: a pair of coral and yellow festive pennants on little wooden poles with flowers. Bottom right: a glowing golden paper lantern next to pink lotus flowers and a green leaf. No words or lettering, no numbers, no borders, no grid lines. Six beautifully painted distinct objects for a Korean temple garden game.'}]
b.submit() if sys.argv[1]=='submit' else b.collect()
