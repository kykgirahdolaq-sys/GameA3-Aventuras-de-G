# Armas dos chefes: fontes

Zips enviados pelo usuário (Pixel Lab, 8 rotações estáticas de 64×64 por arma, **sem animação**):

- `adaga-sonho/` — Adaga do Sonho (Velak). Vista usada na mão e no ícone: `south.png`.
- `chama-abismo/` — Chama do Abismo (Varkhaz). Vista usada: `north.png`.
- `lamento-floresta/` — Lamento da Floresta (Grakkar). Vista usada: `south.png`.

`npm run arte:armas-chefe` (scripts/arte/armas-chefe.mjs) recorta a vista, gera as folhas de mão (640×256)
e os ícones 16×16 (quadros 12, 28 e 29 de `armas.png`). Depois rode `npm run arte:atlas`.
