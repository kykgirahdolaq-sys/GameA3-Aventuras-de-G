# Reescala a Vila de Adriel a partir dos originais (commit 7fcdcd8): construções 0,22x, NPCs na altura do herói,
# mapa e posições encolhidos na mesma proporção. Uma única redução Lanczos por arquivo.
# Já aplicado: rodar de novo encolheria as posições outra vez (registro, não ferramenta de uso contínuo).
import json, math, os, subprocess, io
from PIL import Image
FATOR = 0.22            # construções em relação ao original
ATUAL = 0.3665          # escala que estava no jogo
R = FATOR / ATUAL       # quanto o mapa encolhe
ALTURA_NPC = {'boneco-treino': 46}
ALTURA_PADRAO = 46      # o herói tem 44 px visíveis
ORIG = '7fcdcd8'
P = 'public/assets/pacotes/adriel/'
def original(nome):
    return Image.open(io.BytesIO(subprocess.check_output(['git', 'show', f'{ORIG}:{P}{nome}.png']))).convert('RGBA')
v = json.load(open('src/config/vilaAdriel.json', encoding='utf-8'))
v0 = json.loads(subprocess.check_output(['git', 'show', f'{ORIG}:src/config/vilaAdriel.json']))
for nome, (x, y, base) in v['pecas'].items():
    im = original(nome)
    im.resize((round(im.width * FATOR), round(im.height * FATOR)), Image.LANCZOS).save(P + nome + '.png', optimize=True)
    v['pecas'][nome] = [round(x * R), round(y * R), round(base * R)]
for nome, (fw, fh, n) in v0['folhas'].items():
    im = original(nome); cols = im.width // fw
    quadros = [im.crop((i % cols * fw, i // cols * fh, i % cols * fw + fw, i // cols * fh + fh)) for i in range(n)]
    caixas = [q.getbbox() for q in quadros if q.getbbox()]
    l, t = min(c[0] for c in caixas), min(c[1] for c in caixas)
    r, b = max(c[2] for c in caixas), max(c[3] for c in caixas)
    s = ALTURA_NPC.get(nome, ALTURA_PADRAO) / (b - t)
    # recorta a sobra transparente comum a todos os quadros e reduz cada quadro uma vez
    nw, nh = round((r - l) * s), round((b - t) * s)
    folha = Image.new('RGBA', (nw * min(n, cols), nh * math.ceil(n / cols)))
    for i, q in enumerate(quadros):
        folha.alpha_composite(q.crop((l, t, r, b)).resize((nw, nh), Image.LANCZOS), (i % cols * nw, i // cols * nh))
    folha.save(P + nome + '.png', optimize=True)
    v['folhas'][nome] = [nw, nh, n]
v['folhas'].pop('ferreiro', None)   # o Bram usa a arte original do jogo
for nome, ponto in v['atores'].items():
    v['atores'][nome] = [round(ponto[0] * R), round(ponto[1] * R)]
json.dump(v, open('src/config/vilaAdriel.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
open('src/config/vilaAdriel.json', 'a').write('\n')

# Mapa: grade encolhida por vizinho mais próximo; os arcos dos portais (blocos 3x4) só mudam de lugar.
m = json.load(open('public/assets/maps/cidade.json', encoding='utf-8'))
W, H, T = m['width'], m['height'], m['tilewidth']
NW, NH = math.ceil(W * R), math.ceil(H * R)
arcos = []
for camada in m['layers']:
    if camada['type'] != 'tilelayer': continue
    d = camada['data']
    if camada['name'] == 'vila':
        cel = {(k % W, k // W): g for k, g in enumerate(d) if g}
        novo = [0] * (NW * NH); vistos = set()
        for (x, y) in sorted(cel):
            if (x, y) in vistos: continue
            grupo = [(a, b) for (a, b) in cel if x <= a < x + 3 and y <= b < y + 4]
            vistos.update(grupo); nx, ny = round(x * R), round(y * R); arcos.append(((x, y), (nx, ny)))
            for (a, b) in grupo: novo[(ny + b - y) * NW + nx + a - x] = cel[(a, b)]
    else:
        novo = [d[min(H - 1, int((j + .5) / R)) * W + min(W - 1, int((i + .5) / R))] for j in range(NH) for i in range(NW)]
    camada['data'], camada['width'], camada['height'] = novo, NW, NH
def mover(o):
    tx, ty = o['x'] / T, o['y'] / T
    perto = [a for a in arcos if a[0][0] - 1 <= tx <= a[0][0] + 4 and a[0][1] <= ty <= a[0][1] + 6]
    if perto:
        (ox, oy), (nx, ny) = perto[0]; o['x'] += (nx - ox) * T; o['y'] += (ny - oy) * T
    else:
        o['x'], o['y'] = round(o['x'] * R), round(o['y'] * R)
for camada in m['layers']:
    if camada['type'] == 'objectgroup':
        for o in camada['objects']:
            if camada['name'] == 'npcs' and o['name'] in v['atores']: o['x'], o['y'] = v['atores'][o['name']]
            elif camada['name'] == 'monstros' and o['name'] in v['atores']: o['x'], o['y'] = v['atores'][o['name']]
            else: mover(o)
m['width'], m['height'] = NW, NH
json.dump(m, open('public/assets/maps/cidade.json', 'w', encoding='utf-8'), separators=(',', ':'))
print('mapa', NW, NH, 'arcos', arcos, 'folhas', v['folhas'])
