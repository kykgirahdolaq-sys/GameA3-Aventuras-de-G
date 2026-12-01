export const espadaForjavel = 'espada-cripta';

export const niveisForja = [
  { custo: 0, bonus: 0, aura: 1 },
  { custo: 20, bonus: 1, aura: 1 },
  { custo: 35, bonus: 2, aura: 1 },
  { custo: 55, bonus: 3, aura: 2 },
  { custo: 80, bonus: 4, aura: 2 },
  { custo: 110, bonus: 6, aura: 3 },
  { custo: 150, bonus: 8, aura: 3 },
  { custo: 200, bonus: 10, aura: 4 },
  { custo: 260, bonus: 12, aura: 4 },
  { custo: 340, bonus: 15, aura: 5 }
] as const;

export function nivelForjado(valor: unknown): number {
  return typeof valor === 'number' && Number.isInteger(valor)
    ? Math.max(1, Math.min(niveisForja.length, valor)) : 1;
}

/** Os cinco patamares aprovados das relíquias. O visual é o mesmo em todos. */
export const niveisForjaBoss = niveisForja.slice(0, 5);

export const nivelForjadoBoss = (valor: unknown): number =>
  Math.min(niveisForjaBoss.length, nivelForjado(valor));
