import { describe, expect, it } from 'vitest';
import { newProgress } from './progress';
import { RunState } from './RunState';

describe('RunState.reset', () => {
  it('sem dados começa um menu: não jogando, progresso novo, som padrão', () => {
    const state = new RunState();
    state.reset({});
    expect(state.playing).toBe(false);
    expect(state.progress.mapa).toBe('cidade');
    expect(state.location).toBe('Vila de Adriel');
    expect(state.muted).toBe(false);
    expect(state.devMode).toBe(false);
    expect(state.messages).toEqual([]);
  });

  it('com dados usa o progresso, mensagens, mudo e dev recebidos', () => {
    const state = new RunState();
    const progress = newProgress();
    progress.mapa = 'cume';
    state.reset({ progress, messages: ['oi'], muted: true, dev: true });
    expect(state.playing).toBe(true);
    expect(state.progress).toBe(progress);
    expect(state.location).toBe('Pico das Cinzas');
    expect(state.messages).toEqual(['oi']);
    expect(state.muted).toBe(true);
    expect(state.devMode).toBe(true);
  });

  it('zera o estado da execução anterior e mantém as mesmas coleções', () => {
    const state = new RunState();
    const { sprites, walks, guests, performing } = state;
    state.transitioning = true;
    state.flying = true;
    state.playTime = 99;
    state.lastBossPhase = 3;
    state.stepEndsAtPortal = true;
    state.walkingOnDirt = true;
    state.onlineStatus = 'x';
    performing.set('a', 1);
    sprites.set('a', {} as never);
    state.reset({});
    expect(state.transitioning).toBe(false);
    expect(state.flying).toBe(false);
    expect(state.playTime).toBe(0);
    expect(state.lastBossPhase).toBe(0);
    expect(state.stepEndsAtPortal).toBe(false);
    expect(state.walkingOnDirt).toBe(false);
    expect(state.onlineStatus).toBe('');
    expect(performing.size + sprites.size).toBe(0);
    expect([state.sprites, state.walks, state.guests, state.performing]).toEqual([sprites, walks, guests, performing]);
    expect(state.sprites).toBe(sprites);
  });

  it('descarta as peças do mundo da execução anterior', () => {
    const state = new RunState();
    state.world = { monsters: new Map() } as never;
    state.reset({});
    expect(state.world).toBeUndefined();
  });
});
