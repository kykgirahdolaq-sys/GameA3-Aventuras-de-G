export const tileSize = 32;

export const movimento = {
  walkSpeed: 5,
  dodgeSpeed: 10,
  dodgeInvulnerability: 145,
  controlBuffer: 235,
  idleGrace: 45,
  footstepPan: 0.16,
  // Ciclo dos monstros (dois contatos); o do herói vem de heroiQuadros.ts.
  cycleTiles: { outros: 1 },
  guestDelay: 340,
  guestTeleportTiles: 2
} as const;
