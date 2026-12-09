import argparse
import json
import pathlib
import urllib.request
import urllib.parse
import urllib.error

ROOT = pathlib.Path(__file__).resolve().parent
API = 'http://127.0.0.1:8188'
LEDGER = ROOT / 'jobs.json'
PROMPTS = ROOT / 'prompts-v1.json'
CLIENT = 'jeongnimsa-art-review-20261209-v1'

STYLE = ('A polished hand-painted 2D casual game environment illustration, soft gouache color shapes, '
         'subtle paper texture, clean readable silhouette, delicate colored contours, restrained warm cream '
         'and sage green palette, gentle rounded trees, carefully simplified Korean landscape, refined cozy '
         'storybook art direction, modern premium indie game visual quality, soft directional lighting. ')
PAGODA = ('Jeongnimsa temple site in Buyeo Korea, one slender pale granite Korean stone pagoda, '
          'exactly five stacked stone storeys, five distinct broad thin stone roof slabs that become '
          'progressively smaller toward the top, low square stone pedestal, straight elegant silhouette. ')
LAYOUT = ('Wide 16:9 landscape gameplay background. Elevated shallow angle looking onto a broad open '
          'courtyard. The horizon is high at the upper quarter of the image, only the upper quarter is sky. '
          'The central and lower seventy percent is an uninterrupted flat quiet lawn with a little warm '
          'sand, designed for game targets to be overlaid. Small distant pagoda at far upper left edge, '
          'trees restricted to extreme side edges, no foreground objects, no holes, no paths across the '
          'middle, no buildings or objects in the central playing area. ')
NEGATIVE = ('text, letters, numbers, logo, watermark, title, UI, buttons, border, frame, thick black '
            'outlines, clipart, emoji, flat vector icon, oversaturated, neon, harsh outlines, 3d render, '
            'photograph, photorealistic, realistic photograph, dark foreground, clutter, people, person, '
            'human, mouse, animal, characters, monster, modern buildings, red wooden pagoda, Japanese '
            'temple, Chinese palace, multiple pagodas, mountain in foreground')
JOBS = [
    {'id': 'start-v1', 'slot': 'screen/start', 'seed': 26120901,
     'prompt': STYLE + PAGODA + 'Wide 16:9 title-screen composition. The pagoda is fully visible on the '
     'right third, surrounded by a few softly painted trees on the right and distant greenery. '
     'Warm sunny afternoon, inviting pale blue sky, soft cream clouds. Entire left half is calm pale '
     'sky and smooth warm light meadow, open negative space for a large title to be added later. '
     'No text is drawn. Clear hero landmark, gentle depth, uncluttered composition.'},
    {'id': 'animal-friends-v1', 'slot': 'background/animal_friends', 'seed': 26120902,
     'prompt': STYLE + PAGODA + LAYOUT + 'Gentle sunny morning, pale blue sky, muted fresh green lawn, '
     'small clusters of cream flowers at the very outer corners, peaceful friendly park atmosphere. '
     'No animals or characters, they will be added separately by the game.'},
    {'id': 'colorful-festival-v1', 'slot': 'background/colorful_festival', 'seed': 26120903,
     'prompt': STYLE + PAGODA + LAYOUT + 'Warm late-afternoon festival atmosphere, a sparse strand of '
     'small muted coral and golden triangular pennants near the very top edge. Festive decorations '
     'only at the outer edges. The large central lawn stays completely open and calm. No people.'},
    {'id': 'moonlight-v1', 'slot': 'background/moonlight', 'seed': 26120904,
     'prompt': STYLE + PAGODA + LAYOUT + 'A welcoming moonlit evening, desaturated indigo sky and '
     'light teal grass, a small warm ivory moon in the upper right, pale granite illuminated by '
     'moonlight, sparse tiny stars, a pair of small warm lanterns at the far edges. Bright readable '
     'ground with gentle blue ambient light, cozy and magical rather than dark or frightening.'},
]

def request(path, data=None):
    encoded = None if data is None else json.dumps(data).encode('utf-8')
    req = urllib.request.Request(API + path, data=encoded, headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=20) as response:
        return json.load(response)

def graph(job):
    return {
      '1': {'class_type': 'UNETLoader', 'inputs': {'unet_name': 'anima-base-v1.0.safetensors', 'weight_dtype': 'default'}},
      '2': {'class_type': 'CLIPLoader', 'inputs': {'clip_name': 'qwen_3_06b_base.safetensors', 'type': 'stable_diffusion', 'device': 'default'}},
      '3': {'class_type': 'VAELoader', 'inputs': {'vae_name': 'qwen_image_vae.safetensors'}},
      '4': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['2', 0], 'text': job['prompt']}},
      '5': {'class_type': 'CLIPTextEncode', 'inputs': {'clip': ['2', 0], 'text': NEGATIVE}},
      '6': {'class_type': 'EmptySD3LatentImage', 'inputs': {'width': 1280, 'height': 720, 'batch_size': 1}},
      '7': {'class_type': 'KSampler', 'inputs': {'model': ['1', 0], 'positive': ['4', 0], 'negative': ['5', 0], 'latent_image': ['6', 0], 'seed': job['seed'], 'steps': 24, 'cfg': 4.5, 'sampler_name': 'euler_ancestral', 'scheduler': 'simple', 'denoise': 1.0}},
      '8': {'class_type': 'VAEDecode', 'inputs': {'samples': ['7', 0], 'vae': ['3', 0]}},
      '9': {'class_type': 'ImageScale', 'inputs': {'image': ['8', 0], 'upscale_method': 'lanczos', 'width': 1920, 'height': 1080, 'crop': 'disabled'}},
      '10': {'class_type': 'SaveImage', 'inputs': {'images': ['9', 0], 'filename_prefix': 'jeongnimsa_review_20261209/' + job['id']}}
    }

def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')

def submit():
    records = json.loads(LEDGER.read_text(encoding='utf-8')) if LEDGER.exists() else []
    known = {r['id'] for r in records}
    write_json(PROMPTS, {'style': STYLE, 'negative': NEGATIVE, 'jobs': JOBS})
    for job in JOBS:
        if job['id'] in known:
            continue
        payload = {'prompt': graph(job), 'client_id': CLIENT}
        write_json(ROOT / (job['id'] + '.workflow-api.json'), payload['prompt'])
        result = request('/prompt', payload)
        if result.get('error') or result.get('node_errors'):
            raise RuntimeError(json.dumps(result))
        records.append({'id': job['id'], 'slot': job['slot'], 'prompt_id': result['prompt_id'], 'status': 'queued'})
        write_json(LEDGER, records)
        print(json.dumps(records[-1]), flush=True)

def collect():
    records = json.loads(LEDGER.read_text(encoding='utf-8'))
    for record in records:
        if record['status'] == 'downloaded':
            print(json.dumps(record), flush=True)
            continue
        history = request('/history/' + record['prompt_id']).get(record['prompt_id'])
        if not history:
            print(json.dumps({'id': record['id'], 'status': 'pending'}), flush=True)
            continue
        status = history.get('status', {})
        if status.get('status_str') == 'error':
            record['status'] = 'error'
            record['details'] = status.get('messages')
            write_json(LEDGER, records)
            print(json.dumps(record), flush=True)
            continue
        images = history.get('outputs', {}).get('10', {}).get('images', [])
        if not images:
            print(json.dumps({'id': record['id'], 'status': status}), flush=True)
            continue
        info = images[0]
        query = urllib.parse.urlencode({k: info[k] for k in ('filename', 'subfolder', 'type')})
        out = ROOT / (record['id'] + '.png')
        with urllib.request.urlopen(API + '/view?' + query, timeout=20) as response:
            out.write_bytes(response.read())
        record.update(status='downloaded', output=str(out), comfy_output=info)
        write_json(LEDGER, records)
        print(json.dumps(record), flush=True)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['submit', 'collect'])
    args = parser.parse_args()
    try:
        submit() if args.action == 'submit' else collect()
    except urllib.error.HTTPError as e:
        print(e.read().decode('utf-8', errors='replace')[:4000], flush=True)
        raise
