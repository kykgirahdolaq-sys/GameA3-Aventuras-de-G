import type { Tile } from './progress';

// Percorre todos os tiles que o segmento entre os dois centros cruza.
export function clearShot(from: Tile, to: Tile, blocked: (tile: Tile) => boolean): boolean {
  const dx = Math.abs(to.x - from.x);
  const dy = Math.abs(to.y - from.y);
  const stepX = Math.sign(to.x - from.x);
  const stepY = Math.sign(to.y - from.y);
  let x = from.x;
  let y = from.y;
  let ix = 0;
  let iy = 0;

  while (ix < dx || iy < dy) {
    const cross = (1 + 2 * ix) * dy - (1 + 2 * iy) * dx;
    if (cross === 0) {
      if (blocked({ x: x + stepX, y }) || blocked({ x, y: y + stepY })) return false;
      x += stepX;
      y += stepY;
      ix++;
      iy++;
    } else if (cross < 0) {
      x += stepX;
      ix++;
    } else {
      y += stepY;
      iy++;
    }
    if (blocked({ x, y })) return false;
  }
  return true;
}
