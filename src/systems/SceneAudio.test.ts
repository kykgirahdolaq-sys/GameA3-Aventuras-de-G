import { describe, expect, it, vi } from 'vitest';
import { musicaDoMapa } from '../config/audioChefes';
import { SceneAudio, type SceneAudioHost } from './SceneAudio';
import type { CombatCue } from './CombatAudio';

function makeHost(overrides: Partial<SceneAudioHost> = {}) {
  let muted = false;
  let playing = false;
  let transitioning = false;
  let music: { destroy: () => void; play: () => void } | undefined;
  const calls: string[] = [];
  const host: SceneAudioHost = {
    get muted() { return muted; },
    setMuted: (value: boolean) => { muted = value; },
    get playing() { return playing; },
    get transitioning() { return transitioning; },
    velakFight: undefined,
    varkhazMusic: undefined,
    velakMusic: { setMuted: () => {} },
    combatAudio: {
      play: () => calls.push('combatAudio.play'),
      stop: () => calls.push('combatAudio.stop')
    } as any,
    getMusic: () => music as any,
    setMusic: (value: { destroy: () => void; play: () => void } | undefined) => { music = value; },
    sound: {
      play: () => calls.push('sound.play'),
      add: () => ({ destroy: () => calls.push('music.destroy'), play: () => {} }) as any
    } as any,
    saveSoundMuted: () => calls.push('saveSoundMuted'),
    progress: { mapa: 'vila' },
    naSalaDoChefe: () => false,
    ...overrides
  };
  const audio = new SceneAudio(host);
  return {
    audio, calls,
    setMuted: (value: boolean) => { muted = value; },
    setPlaying: (value: boolean) => { playing = value; },
    setTransitioning: (value: boolean) => { transitioning = value; },
    setMusic: (value: { destroy: () => void; play: () => void } | undefined) => { music = value; },
    getMusic: () => music
  };
}

describe('SceneAudio', () => {
  it('não toca música se estiver mutado', () => {
    const { audio, setMuted, getMusic } = makeHost();
    setMuted(true);
    audio.startMusic();
    expect(getMusic()).toBeUndefined();
  });

  it('toca música se não estiver mutado, sem música tocando e sem chefe ativo', () => {
    const { audio, setPlaying, getMusic } = makeHost();
    setPlaying(true);
    audio.startMusic();
    expect(getMusic()).toBeDefined();
  });

  it('não toca música se uma luta de chefe estiver ativa', () => {
    const { audio, setPlaying, getMusic } = makeHost({ velakFight: { active: true } });
    setPlaying(true);
    audio.startMusic();
    expect(getMusic()).toBeUndefined();
  });

  it('desligar áudio para a música, chama combatAudio.stop e saveSoundMuted', () => {
    const { audio, calls, setPlaying, getMusic } = makeHost();
    setPlaying(true);
    audio.startMusic();
    expect(getMusic()).toBeDefined();
    audio.toggleAudio();
    expect(getMusic()).toBeUndefined();
    expect(calls).toContain('combatAudio.stop');
    expect(calls).toContain('saveSoundMuted');
    expect(calls).toContain('music.destroy');
  });

  it('ligar áudio retoma a música se estiver jogando', () => {
    const { audio, setMuted, setPlaying, getMusic } = makeHost();
    setMuted(true);
    setPlaying(true);
    audio.toggleAudio();
    expect(getMusic()).toBeDefined();
  });

  it('playCombat não toca se estiver em transição', () => {
    const { audio, setPlaying, setTransitioning, calls } = makeHost();
    setPlaying(true);
    setTransitioning(true);
    audio.playCombat('impacto-fisico' as CombatCue);
    expect(calls).not.toContain('combatAudio.play');
  });

  it('playSound não toca se estiver mutado', () => {
    const { audio, setMuted, calls } = makeHost();
    setMuted(true);
    audio.playSound('item');
    expect(calls).not.toContain('sound.play');
  });
});

describe('música da arena e sala do chefe', () => {
  it('para ao entrar na sala do chefe e volta ao sair', () => {
    let sala = false;
    const { audio, calls, setPlaying, getMusic } = makeHost({ naSalaDoChefe: () => sala });
    setPlaying(true);
    audio.startMusic();
    expect(getMusic()).toBeDefined();
    sala = true;
    audio.heroiMudouDeLugar();
    expect(getMusic()).toBeUndefined();
    expect(calls).toContain('music.destroy');
    sala = false;
    audio.heroiMudouDeLugar();
    expect(getMusic()).toBeDefined();
  });

  it('não recomeça na sala do chefe depois da vitória nem ao religar o som', () => {
    const { audio, setMuted, setPlaying, getMusic } = makeHost({ naSalaDoChefe: () => true });
    setPlaying(true);
    audio.startMusic();
    expect(getMusic()).toBeUndefined();
    setMuted(true);
    audio.toggleAudio();
    expect(getMusic()).toBeUndefined();
  });

  it('andar na arena não reinicia a música que já toca', () => {
    const { audio, setPlaying, getMusic } = makeHost();
    setPlaying(true);
    audio.startMusic();
    const antes = getMusic();
    audio.heroiMudouDeLugar();
    expect(getMusic()).toBe(antes);
  });

  it('não sobrepõe o tema genérico à trilha do Velak antes da luta ou ao religar o som', () => {
    const setMutedDoVelak = vi.fn();
    const { audio, setPlaying, getMusic } = makeHost({
      progress: { mapa: 'sonho' }, velakMusic: { setMuted: setMutedDoVelak }
    });
    setPlaying(true);
    audio.startMusic();
    audio.heroiMudouDeLugar();
    audio.toggleAudio();
    audio.toggleAudio();
    expect(setMutedDoVelak.mock.calls).toEqual([[true], [false]]);
    expect(getMusic()).toBeUndefined();
  });

  it('as duas arenas usam a música enviada, em loop com pontos de volta', () => {
    expect(musicaDoMapa('ruinas')).toMatchObject({ chave: 'tema-ruinas' });
    expect(musicaDoMapa('cume')).toMatchObject({ chave: 'tema-cume' });
    expect(musicaDoMapa('sonho')).toBeUndefined();
  });
});

describe('SceneAudio com estado vivo no host', () => {
  it('lê muted/playing/transitioning atuais, não os da criação', () => {
    const state = { muted: false, playing: false, transitioning: true };
    const play = vi.fn();
    const audio = new SceneAudio({
      get muted() { return state.muted; },
      setMuted: (value: boolean) => { state.muted = value; },
      get playing() { return state.playing; },
      get transitioning() { return state.transitioning; },
      combatAudio: { play, stop: vi.fn() },
      getMusic: () => undefined, setMusic: vi.fn(),
      sound: { play: vi.fn(), add: vi.fn() },
      saveSoundMuted: vi.fn(),
      progress: { mapa: 'cidade' }
    } as unknown as ConstructorParameters<typeof SceneAudio>[0]);
    audio.playCombat('impacto-fisico');
    expect(play).not.toHaveBeenCalled();
    state.playing = true;
    state.transitioning = false;
    audio.playCombat('impacto-fisico');
    expect(play).toHaveBeenCalledTimes(1);
    audio.toggleAudio();
    expect(state.muted).toBe(true);
    audio.playCombat('impacto-fisico');
    expect(play).toHaveBeenCalledTimes(1);
  });
});
