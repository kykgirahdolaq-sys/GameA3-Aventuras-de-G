/** Penalidade leve de morte (etapa 2.4): números e catálogo do debuff. */
export const PERDA_XP_MORTE = 0.10;
export const PERDA_OURO_MORTE = 0.10;

/** Sem resposta do painel de morte, volta à vila sozinho depois disto. */
export const ESPERA_MORTE_MS = 60_000;

export const MARCA_DA_QUEDA = 'marca-da-queda';

export const debuffs = {
  [MARCA_DA_QUEDA]: {
    id: MARCA_DA_QUEDA,
    nome: 'Marca da Queda',
    descricao: 'Você caiu em combate. Ainda sem efeito.',
    /** Nenhuma poção ou consumível remove; permanente por enquanto. */
    removivel: false
  }
} as const;

export type DebuffId = keyof typeof debuffs;
export const debuffIds = Object.keys(debuffs) as DebuffId[];
export const ehDebuff = (id: unknown): id is DebuffId => typeof id === 'string' && id in debuffs;

/** Tela de morte (2.4b): tempos em ms, volume 0-1 e brasas. O jogo escurece aos poucos; o letreiro entra durante o escurecer. */
export const telaMorte = {
  escurecerMs: 1600,
  escurecerAlfa: 0.9,
  letreiroAtrasoMs: 450,
  letreiroEntradaMs: 1000,
  letreiroZoomInicial: 1.25,
  /** Largura do letreiro em pixels do jogo (480x270): 300 = 1:1 do PNG de 1200 px em 1920x1080. */
  letreiroLargura: 300,
  brilhoMin: 0.04,
  brilhoMax: 0.26,
  brilhoPulsoMs: 1500,
  brasas: 14,
  /** Texto, frase e botão aparecem depois do letreiro. */
  textosAtrasoMs: 1900,
  textosEntradaMs: 450,
  volumeMusica: 0.6
} as const;
