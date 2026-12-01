import { telaMorte } from '../config/death';

/** Garante animação e música uma vez por morte (reabrir com o painel aberto não repete). Sem Phaser: testável. */
export class ControleMorte {
  private ativa = false;

  constructor(private readonly tocar: (volume: number) => void, private readonly mudo: () => boolean) {}

  /** Retorna true se esta chamada começou a morte (anima); false se já estava aberta. */
  iniciar(): boolean {
    if (this.ativa) return false;
    this.ativa = true;
    if (!this.mudo()) {
      try { this.tocar(telaMorte.volumeMusica); } catch { /* navegador bloqueou o áudio: segue sem som */ }
    }
    return true;
  }

  encerrar(): void { this.ativa = false; }
}
