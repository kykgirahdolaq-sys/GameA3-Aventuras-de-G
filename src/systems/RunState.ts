import { maps } from '../config/world';
import { newProgress, type Progress } from './progress';
import { readSoundMuted } from './settings';
import type { WorldPieces } from './WorldSceneSetup';

export interface RunOptions {
  progress?: Progress;
  messages?: string[];
  muted?: boolean;
  dev?: boolean;
  retornoPortal?: boolean;
}

/**
 * Estado mutável de uma execução da cena. Os módulos recebem este objeto (ou funções que o leem),
 * nunca cópias de seus campos. As coleções são esvaziadas no `reset`, não recriadas.
 */
export class RunState {
  progress: Progress = newProgress();
  messages: string[] = [];
  location = '';
  playing = false;
  muted = false;
  onlineStatus = '';
  devMode = false;
  flying = false;
  transitioning = false;
  playTime = 0;
  lastBossPhase = 0;
  stepEndsAtPortal = false;
  walkingOnDirt = false;
  /** Peças do mundo montadas por `WorldSceneSetup`; nasce `undefined` a cada execução. */
  world?: WorldPieces;
  readonly sprites = new Map<string, import('phaser').GameObjects.Sprite>();
  readonly walks = new Map<string, import('./WalkAnimator').WalkAnimator>();
  readonly guests = new Map<string, import('./GuestMotion').GuestMotion>();
  readonly performing = new Map<string, number>();

  reset(data: RunOptions = {}): void {
    this.playing = Boolean(data.progress);
    this.progress = data.progress ?? newProgress();
    this.messages = data.messages ?? [];
    this.muted = data.muted ?? readSoundMuted();
    this.playTime = 0;
    this.lastBossPhase = 0;
    this.transitioning = false;
    this.world = undefined;
    this.sprites.clear();
    this.guests.clear();
    this.onlineStatus = '';
    this.performing.clear();
    this.devMode = data.dev === true;
    this.flying = false;
    this.walks.clear();
    this.stepEndsAtPortal = false;
    this.walkingOnDirt = false;
    this.location = maps[this.progress.mapa];
  }
}
