"""Recorta o fundo rosa do letreiro "VOCÊ MORREU" (tela de morte, etapa 2.4b).
Uso: python -I scripts/arte/letreiro-morte.py   (lê docs/arte/recebidos/tela-morte, grava public/assets/ui/letreiro-morte.png
e a folha de conferência em Shared/aventuras-de-g/teste-tela/recorte-letreiro.png)
Método: desmistura contra a cor-chave (alpha mínimo que explica o pixel + miolo opaco por distância), o que descontamina a borda."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
raiz = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
src = os.path.join(raiz, 'docs/arte/recebidos/tela-morte/Red_text_you_died_display_47635f94.jpg')
saida = os.path.join(raiz, 'public/assets/ui/letreiro-morte.png')
folha = 'docs/arte/fontes/recorte-letreiro.png'
LARGURA = 1200
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.float64)
# cor do fundo: mediana das bordas, com gradiente suave (blur grande sobre o que é fundo)
chave = np.median(np.concatenate([a[:20].reshape(-1,3), a[-20:].reshape(-1,3), a[:, :20].reshape(-1,3), a[:, -20:].reshape(-1,3)]), axis=0)
bg = np.broadcast_to(chave, a.shape).copy()
d = np.sqrt(((a - chave) ** 2).sum(-1))
# alpha mínimo: fg = (p-(1-al)*bg)/al precisa ficar em [0,255]
al_min = np.clip(1 - (a / np.maximum(bg, 1)).min(-1), 0, 1)
al_dist = np.clip((d - 40) / 60, 0, 1)
# corpo das letras/adornos: pixels bem avermelhados/escuros (G baixo); o resto é o brilho rosado da fonte
corpo = np.clip((78 - a[..., 1]) / 20, 0, 1)
corpo = np.asarray(Image.fromarray((corpo*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float64) / 255
corpo = np.maximum(corpo, np.clip((d - 150) / 40, 0, 1))
# halo vira sombra escura avermelhada fixa (sem rosa sobre fundo escuro), alfa só o necessário
al_halo = al_min * 0.6
al = corpo * np.maximum(al_dist, al_min) + (1 - corpo) * al_halo
al[d < 8] = 0
al = np.asarray(Image.fromarray((al*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float64) / 255
safe = np.maximum(al, 1e-3)[..., None]
fg_c = np.clip((a - (1 - al[..., None]) * bg) / safe, 0, 255)
fg = fg_c * corpo[..., None] + np.array([22, 4, 8]) * (1 - corpo[..., None])
# cantos quase transparentes: sem cor de rosa residual
fg[al < 0.05] = 0
rgba = np.dstack([fg, al * 255]).astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
caixa = img.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
m = 12
caixa = (max(caixa[0]-m,0), max(caixa[1]-m,0), min(caixa[2]+m,img.width), min(caixa[3]+m,img.height))
img = img.crop(caixa)
h = round(img.height * LARGURA / img.width)
img = img.resize((LARGURA, h), Image.LANCZOS)
# premultiplica antes não é necessário: LANCZOS em RGBA do Pillow já pondera pela alfa
img.save(saida, optimize=True)
print('letreiro', img.size, os.path.getsize(saida)//1024, 'KB')
# folha: ampliado em fundo escuro e claro
def sobre(cor, esc=1.0):
    f = Image.new('RGBA', img.size, cor); f.alpha_composite(img); return f
W, H = img.size
fl = Image.new('RGB', (W, H*2 + 10), (128, 128, 128))
fl.paste(sobre((12, 6, 8, 255)).convert('RGB'), (0, 0))
fl.paste(sobre((232, 226, 210, 255)).convert('RGB'), (0, H + 10))
os.makedirs(os.path.dirname(folha), exist_ok=True)
fl.save(folha)
# zoom 2x do trecho da borda (letras V O) sobre escuro e claro
z = img.crop((0, int(H*0.3), 420, int(H*0.75)))
z = z.resize((z.width*3, z.height*3), Image.NEAREST)
zf = Image.new('RGB', (z.width*2+10, z.height), (128,128,128))
for i, c in enumerate([(12,6,8,255),(232,226,210,255)]):
    t = Image.new('RGBA', z.size, c); t.alpha_composite(z); zf.paste(t.convert('RGB'), (i*(z.width+10), 0))
zf.save(folha.replace('.png', '-zoom.png'))
