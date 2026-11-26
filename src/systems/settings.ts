const muteKey = 'aventuras-de-g:som-mudo';

export function readSoundMuted(): boolean {
  try {
    return localStorage.getItem(muteKey) === '1';
  } catch {
    return false;
  }
}

export function saveSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(muteKey, muted ? '1' : '0');
  } catch {
    // O ajuste continua valendo na sessão atual.
  }
}

const graphicsKey = 'aventuras-de-g:graficos';
export const qualities = ['Baixa', 'Média', 'Alta'] as const;
export type Quality = typeof qualities[number];
export interface GraphicsSettings { quality: Quality; shake: boolean }

export function readGraphics(): GraphicsSettings {
  try {
    const data = JSON.parse(localStorage.getItem(graphicsKey) ?? '{}');
    return {
      quality: qualities.includes(data?.quality) ? data.quality : 'Média',
      shake: data?.shake !== false
    };
  } catch {
    return { quality: 'Média', shake: true };
  }
}

export function saveGraphics(settings: GraphicsSettings): void {
  try {
    localStorage.setItem(graphicsKey, JSON.stringify(settings));
  } catch {
    // A opção continua valendo nesta sessão.
  }
}
