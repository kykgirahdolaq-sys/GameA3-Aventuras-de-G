export const maps = {
  cidade: 'Vila de Adriel',
  ruinas: 'Cripta do Vigia',
  cume: 'Pico das Cinzas',
  sonho: 'Templo dos Sonhos'
} as const;

export type MapId = keyof typeof maps;
export const mapIds = Object.keys(maps) as MapId[];

export const isMap = (value: unknown): value is MapId =>
  typeof value === 'string' && Object.hasOwn(maps, value);

export const enemies = {
  'boneco-treino': { name: 'Boneco de treino', health: 100, damage: 0, speed: 1, sight: 0, xp: 0, gold: 0 },
  rato: { name: 'Rato da cripta', health: 20, damage: 4, speed: 2.6, sight: 5, xp: 15, gold: 8 },
  goblin: { name: 'Goblin saqueador', health: 36, damage: 6, speed: 2.4, sight: 5, xp: 25, gold: 14 },
  esqueleto: { name: 'Sentinela esqueletal', health: 42, damage: 7, speed: 2, sight: 5, xp: 30, gold: 15 },
  lobo: { name: 'Lobo sombrio', health: 38, damage: 7, speed: 3.1, sight: 6, xp: 30, gold: 12 },
  orc: { name: 'Orc berserker', health: 56, damage: 9, speed: 1.8, sight: 5, xp: 40, gold: 22 },
  troll: { name: 'Troll da caverna', health: 72, damage: 11, speed: 1.4, sight: 4, xp: 55, gold: 28 },
  'troll-chefe': { name: 'GRAKKAR, o Troll do Gelo Eterno', health: 1000, damage: 12, speed: 1.2, sight: 8, xp: 100, gold: 80 },
  dragao: { name: 'Varkhaz, o Dragão das Cinzas', health: 1250, damage: 13, speed: 1, sight: 10, xp: 150, gold: 120 },
  velak: { name: 'Velak, o Dragão do Sonho', health: 1500, damage: 16, speed: 1, sight: 12, xp: 330, gold: 350 }
} as const;

export type EnemyId = keyof typeof enemies;
export const isEnemy = (value: string): value is EnemyId => Object.hasOwn(enemies, value);
