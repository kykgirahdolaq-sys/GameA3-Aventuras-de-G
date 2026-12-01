export const caminhos = {
  guerreiro: { nome: 'Guerreiro', evolucao: 'Mestre de Armas', cor: 0xff935f },
  mago: { nome: 'Mago', evolucao: 'Arquimago', cor: 0x86baff },
  bruxo: { nome: 'Bruxo', evolucao: 'Tecelão do Abismo', cor: 0xc78aff },
  ladino: { nome: 'Ladino', evolucao: 'Lâmina Sombria', cor: 0x86e4bf },
  arqueiro: { nome: 'Arqueiro', evolucao: 'Olho da Tempestade', cor: 0xa6e477 }
} as const;

export type Caminho = keyof typeof caminhos;
export const idsCaminhos = Object.keys(caminhos) as Caminho[];
export const ehCaminho = (id: unknown): id is Caminho => typeof id === 'string' && Object.hasOwn(caminhos, id);

export type TipoDano = 'corpo' | 'magia' | 'arco';
export interface Efeito {
  tipo: TipoDano;
  poder: number;
  mana: number;
  alcance: number;
  recarga: number;
  raio?: number;
  cura?: number;
  dreno?: number;
  escudo?: number;
  lentidao?: number;
  furtividade?: number;
  forja?: number;
}

export const bonusPassivos = {
  corpo: 'Dano corpo a corpo',
  magia: 'Dano mágico',
  arco: 'Dano de arquearia',
  basico: 'Dano dos ataques comuns',
  defesa: 'Redução de dano recebido',
  mana: 'Redução do custo de mana',
  cura: 'Potência da cura por habilidades',
  escudo: 'Capacidade do escudo',
  recarga: 'Redução da recarga de habilidades'
} as const;
export type Bonus = keyof typeof bonusPassivos;
type Identidade = { id: string; caminho: Caminho; nome: string };
export type Tecnica = Identidade & (
  { grupo: 'base' | 'evolucao' | 'ultimate'; efeito: Efeito } |
  { grupo: 'hibrida'; origem: Caminho; efeito: Efeito }
);
export type Skill = Tecnica |
  (Identidade & { grupo: 'passiva'; bonus: Bonus; valor: number }) |
  (Identidade & { grupo: 'hibrida'; origem: Caminho; efeito: null });

type Receita = [nome: string, poder: number, mana: number, alcance: number, recarga: number, extra?: Partial<Efeito>];
type ReceitaPassiva = [nome: string, bonus: Bonus, valor: number];
type Catalogo = {
  tipo: TipoDano;
  base: Receita[];
  evolucao: Receita[];
  passiva: ReceitaPassiva[];
  ultimate: Receita[];
};

const catalogos: Record<Caminho, Catalogo> = {
  guerreiro: {
    tipo: 'corpo',
    base: [
      ['Corte de Guarda', 1.6, 4, 1, 1.3], ['Quebra-Escudo', 2.1, 7, 1, 3],
      ['Varredura de Aço', 1.2, 8, 0, 4, { raio: 1 }], ['Investida de Ferro', 1.85, 7, 2, 3.5],
      ['Postura de Ferro', 0, 8, 0, 9, { escudo: .19 }], ['Pancada no Chão', 1.3, 8, 1, 6, { lentidao: 2.5 }],
      ['Corte de Retorno', 2.25, 10, 1, 5, { escudo: .09 }]
    ],
    evolucao: [
      ['Furacão de Lâminas', 2, 13, 0, 8, { raio: 2 }], ['Aço Inquebrável', 0, 14, 0, 15, { escudo: .33 }],
      ['Execução do Mestre', 3.4, 16, 1, 9]
    ],
    passiva: [['Braço de Aço', 'corpo', .14], ['Pés Firmes', 'defesa', .1], ['Fio Afiado', 'basico', .12], ['Vontade Inabalável', 'escudo', .2]],
    ultimate: [
      ['Terremoto do Arsenal', 4.3, 25, 0, 38, { raio: 3, lentidao: 4 }],
      ['Juramento de Ferro', 0, 22, 0, 42, { escudo: .55, cura: .18 }],
      ['Sentença de Aço', 6.4, 28, 1, 40]
    ]
  },
  mago: {
    tipo: 'magia',
    base: [
      ['Centelha Arcana', 1.45, 4, 4, 1.4], ['Orbe Ígneo', 1.55, 8, 4, 4, { raio: 1 }],
      ['Agulha de Gelo', 1.4, 6, 5, 4, { lentidao: 2.8 }], ['Barreira Arcana', 0, 8, 0, 9, { escudo: .16 }],
      ['Pulso de Raio', 2, 8, 3, 4], ['Nova Glacial', 1.25, 9, 0, 7, { raio: 2, lentidao: 2 }],
      ['Cometa Menor', 2.45, 12, 5, 6]
    ],
    evolucao: [
      ['Prisão de Cristal', 1.8, 13, 5, 9, { raio: 1, lentidao: 4 }], ['Lança de Plasma', 3.2, 15, 6, 7],
      ['Órbita Arcana', 1.9, 14, 0, 10, { raio: 2, escudo: .12 }]
    ],
    passiva: [['Teoria Arcana', 'magia', .15], ['Reserva de Éter', 'mana', .14], ['Isolamento', 'escudo', .2], ['Tempo Dobrado', 'recarga', .12]],
    ultimate: [
      ['Chuva de Meteoros', 4.6, 28, 6, 40, { raio: 2 }], ['Zero Absoluto', 3.8, 25, 4, 37, { raio: 2, lentidao: 5 }],
      ['Ruptura Arcana', 6.3, 30, 5, 45]
    ]
  },
  bruxo: {
    tipo: 'magia',
    base: [
      ['Agulha Sombria', 1.5, 4, 4, 1.6], ['Sifão Vital', 1.35, 7, 3, 5, { dreno: .3 }],
      ['Maldição dos Grilhões', 1.15, 7, 4, 5, { lentidao: 3.2 }], ['Círculo Profano', 1.25, 8, 0, 5, { raio: 2 }],
      ['Pacto de Cinzas', 0, 8, 0, 11, { escudo: .13, cura: .08 }], ['Espinho Abissal', 2.2, 9, 4, 5],
      ['Mordida do Vazio', 1.8, 10, 2, 7, { dreno: .45 }]
    ],
    evolucao: [
      ['Colheita de Almas', 1.75, 15, 3, 10, { raio: 2, dreno: .2 }],
      ['Nó do Abismo', 2.15, 14, 4, 9, { raio: 1, lentidao: 3.6 }],
      ['Rasgo do Véu', 3.2, 16, 4, 8]
    ],
    passiva: [['Sangue Frio', 'cura', .2], ['Sussurro do Vazio', 'magia', .14], ['Pele de Cinzas', 'defesa', .09], ['Pacto Econômico', 'mana', .13]],
    ultimate: [
      ['Abismo Faminto', 4, 26, 4, 42, { raio: 2, dreno: .28 }], ['Dilúvio de Cinzas', 4.2, 26, 5, 38, { raio: 2, lentidao: 4 }],
      ['Ceifa da Alma', 5.5, 28, 3, 42, { dreno: .45 }]
    ]
  },
  ladino: {
    tipo: 'corpo',
    base: [
      ['Talho Ligeiro', 1.5, 4, 1, 1.25], ['Finta Cortante', 1.6, 7, 2, 3.5],
      ['Manto de Fumaça', 0, 8, 0, 10, { furtividade: 2.8 }],
      ['Lâmina Entorpecente', 1.4, 7, 1, 5, { lentidao: 3 }],
      ['Dança das Adagas', 1.35, 9, 0, 5, { raio: 1 }], ['Estocada Oculta', 2.35, 10, 1, 5],
      ['Corte de Fuga', 1.75, 10, 1, 7, { furtividade: 1.8 }]
    ],
    evolucao: [
      ['Emboscada Silenciosa', 3.15, 14, 2, 8], ['Nuvem de Navalhas', 2, 14, 0, 9, { raio: 2, lentidao: 2.5 }],
      ['Desaparecer', 0, 14, 0, 16, { furtividade: 5 }]
    ],
    passiva: [['Lâmina Sob a Manga', 'corpo', .14], ['Mãos Rápidas', 'recarga', .12], ['Passos Leves', 'defesa', .09], ['Golpe Preciso', 'basico', .13]],
    ultimate: [
      ['Um Instante de Escuridão', 4.1, 25, 0, 40, { raio: 2, furtividade: 4.5 }],
      ['Corte do Silêncio', 6.4, 28, 2, 39], ['Eclipse das Adagas', 4.1, 26, 2, 41, { raio: 2, lentidao: 4.5 }]
    ]
  },
  arqueiro: {
    tipo: 'arco',
    base: [
      ['Disparo Preciso', 1.55, 4, 5, 1.6], ['Flecha de Trava', 1.3, 7, 5, 5, { lentidao: 3 }],
      ['Tiro de Impacto', 2.15, 8, 4, 4], ['Rajada Curta', 1.2, 8, 3, 5, { raio: 1 }],
      ['Camuflagem do Batedor', 0, 7, 0, 11, { furtividade: 2.5 }],
      ['Flecha de Vigia', 1.85, 8, 7, 5], ['Estilhaço de Cobre', 1.5, 10, 5, 7, { raio: 1, lentidao: 2 }]
    ],
    evolucao: [
      ['Flecha do Horizonte', 3.2, 15, 8, 8], ['Chuvisco de Pontas', 2.1, 14, 6, 9, { raio: 2 }],
      ['Disparo de Ventania', 2.45, 14, 6, 10, { lentidao: 4.5 }]
    ],
    passiva: [['Pulso Firme', 'arco', .16], ['Aljava Ágil', 'recarga', .12], ['Olhar do Caçador', 'basico', .12], ['Respiração Contida', 'mana', .12]],
    ultimate: [
      ['Tempestade de Flechas', 4.4, 27, 7, 42, { raio: 2 }], ['Tiro no Olho da Tempestade', 6.6, 30, 8, 42],
      ['Cerco dos Ventos', 3.9, 26, 6, 38, { raio: 2, lentidao: 5 }]
    ]
  }
};

const estilosHibridos: Record<Caminho, Omit<Efeito, 'mana'>> = {
  guerreiro: { tipo: 'corpo', poder: 2.2, alcance: 1, recarga: 13, escudo: .08 },
  mago: { tipo: 'magia', poder: 2.2, alcance: 5, recarga: 14, raio: 1 },
  bruxo: { tipo: 'magia', poder: 2.2, alcance: 4, recarga: 14, dreno: .16 },
  ladino: { tipo: 'corpo', poder: 2.2, alcance: 1, recarga: 12, furtividade: 1.1 },
  arqueiro: { tipo: 'arco', poder: 2.2, alcance: 7, recarga: 13 }
};

// O caminho de origem dá o efeito. O principal define o tipo de ataque, alcance e nome.
const afinidades: Record<Caminho, [nome: string, extra: Partial<Efeito>]> = {
  guerreiro: ['Impacto de Ferro', { poder: 2.85, lentidao: 2.5 }],
  mago: ['Chama Arcana', { poder: 2.25, raio: 1 }],
  bruxo: ['Pacto Vital', { poder: 2.35, dreno: .4 }],
  ladino: ['Véu Sombrio', { poder: 2.1, furtividade: 2.8 }],
  arqueiro: ['Cerne da Ventania', { poder: 2.3, lentidao: 2 }]
};

function montarHibrida(caminho: Caminho, origem: Caminho): Skill {
  const id = `${caminho}/hibrida/${origem}`;
  const grupo = 'hibrida';
  if (caminho === 'mago' && origem === 'guerreiro') {
    return { id, caminho, origem, grupo, nome: 'Mago de Batalha', efeito: null };
  }
  const base = { id, caminho, origem, grupo } as const;
  if (caminho === 'guerreiro' && origem === 'mago') {
    return { ...base, nome: 'Forja Ígnea', efeito: { tipo: 'corpo', poder: 0, mana: 13, alcance: 0, recarga: 17, forja: 7 } };
  }
  if (caminho === 'ladino' && origem === 'mago') {
    return { ...base, nome: 'Manto das Sombras de Fogo',
      efeito: { tipo: 'magia', poder: 2.4, mana: 14, alcance: 0, recarga: 15, raio: 2, furtividade: 3.8 } };
  }
  const [nome, extra] = afinidades[origem];
  return { ...base, nome: `${nome} · ${caminhos[caminho].nome}`,
    efeito: { ...estilosHibridos[caminho], mana: 13, ...extra } };
}

export const skills = idsCaminhos.flatMap(caminho => {
  const catalogo = catalogos[caminho];
  const tecnicas = (['base', 'evolucao', 'ultimate'] as const).flatMap(grupo =>
    catalogo[grupo].map(([nome, poder, mana, alcance, recarga, extra], i): Skill => ({
      id: `${caminho}/${grupo}/${i + 1}`, caminho, grupo, nome,
      efeito: { tipo: catalogo.tipo, poder, mana, alcance, recarga, ...extra }
    })));
  const passivas = catalogo.passiva.map(([nome, bonus, valor], i): Skill => ({
    id: `${caminho}/passiva/${i + 1}`, caminho, grupo: 'passiva', nome, bonus, valor
  }));
  return [...tecnicas, ...passivas, ...idsCaminhos.filter(origem => origem !== caminho).map(origem => montarHibrida(caminho, origem))];
});

const porId = new Map(skills.map(skill => [skill.id, skill]));
export const obterSkill = (id: unknown): Skill | undefined => typeof id === 'string' ? porId.get(id) : undefined;
