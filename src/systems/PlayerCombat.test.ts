import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { Direction } from 'grid-engine';
import { movimento } from '../config/movimento';
import { ammunition, type RangedWeapon } from '../config/ranged';
import { weaponArt } from '../config/weaponArt';
import { Monster } from '../entities/Monster';
import { newProgress, type Tile } from './progress';
import { PlayerCombat, type PlayerCombatHost } from './PlayerCombat';

function makeSprite(x = 0, y = 0) {
  const sprite: Record<string, any> = {
    x, y, width: 32, height: 64,
    clearTint: vi.fn(), destroy: vi.fn(),
    setDepth: vi.fn(() => sprite), setScale: vi.fn(() => sprite), setAngle: vi.fn(() => sprite),
    setTint: vi.fn(() => sprite), once: vi.fn(() => sprite), play: vi.fn(() => sprite)
  };
  return sprite;
}

function fixture() {
  const progress = newProgress();
  let now = 0;
  let playerTile: Tile = { x: 0, y: 0 };
  let facing = Direction.RIGHT;
  let target: Monster | undefined;
  let rangedWeapon: RangedWeapon | undefined;
  let selectedAmmo: keyof typeof ammunition | null = null;
  let moving = false;
  let uiBlocked = false;
  let transitioning = false;
  let flying = false;
  let invulnerableUntil = 0;
  const blocked = new Set<string>();
  const monsters = new Map<string, { monster: Monster; tile: Tile }>();
  const tweens: Array<{ onComplete?: () => void; onUpdate?: () => void }> = [];
  const delayed: Array<{ delay: number; callback: () => void }> = [];
  const speeds: number[] = [];
  const player = makeSprite() as unknown as Phaser.GameObjects.Sprite;
  const scene = {
    cameras: { main: { getWorldPoint: (x: number, y: number) => ({ x, y }) } },
    time: {
      now: 0,
      delayedCall: (delay: number, callback: () => void) => { delayed.push({ delay, callback }); }
    },
    add: {
      sprite: (x: number, y: number) => makeSprite(x, y),
      rectangle: (x: number, y: number) => makeSprite(x, y)
    },
    tweens: { add: (config: { onComplete?: () => void; onUpdate?: () => void }) => { tweens.push(config); return config; } }
  } as unknown as Phaser.Scene;
  const host: PlayerCombatHost = {
    scene, progress, player,
    playerTile: () => playerTile,
    facing: () => facing,
    turnTowards: direction => { facing = direction; },
    target: () => target,
    monsters: () => [...monsters.values()].map(entry => entry.monster),
    hasMonster: monster => monsters.has(monster.id),
    tileOf: monster => monsters.get(monster.id)!.tile,
    rangedWeapon: () => rangedWeapon,
    selectedAmmo: () => selectedAmmo,
    damage: () => 10,
    now: () => now,
    playing: () => true,
    transitioning: () => transitioning,
    flying: () => flying,
    uiBlocksCombat: () => uiBlocked,
    invulnerableUntil: () => invulnerableUntil,
    heroMoving: () => moving,
    isBoss: () => false,
    isWalkable: tile => !blocked.has(`${tile.x},${tile.y}`),
    tileInDirection: direction => direction === Direction.RIGHT ? { x: playerTile.x + 1, y: playerTile.y }
      : direction === Direction.LEFT ? { x: playerTile.x - 1, y: playerTile.y }
      : direction === Direction.DOWN ? { x: playerTile.x, y: playerTile.y + 1 }
      : { x: playerTile.x, y: playerTile.y - 1 },
    setMonsterSpeed: (_monster, speed) => speeds.push(speed),
    hand: () => ({ x: 10, y: 10 }),
    playCombat: vi.fn(),
    say: vi.fn(),
    save: vi.fn(),
    damageMonster: vi.fn(),
    hitSparks: vi.fn()
  };
  const combat = new PlayerCombat(host);
  const enemySprite = makeSprite(32, 0) as unknown as Phaser.GameObjects.Sprite;
  const enemy = new Monster('rato-1', 'rato', enemySprite, { x: 1, y: 0 });
  monsters.set(enemy.id, { monster: enemy, tile: { x: 1, y: 0 } });
  return {
    combat, host, progress, enemy, monsters, tweens, delayed, speeds,
    setNow: (value: number) => { now = value; scene.time.now = value; },
    setPlayerTile: (tile: Tile) => { playerTile = tile; },
    setTarget: (value?: Monster) => { target = value; },
    setRangedWeapon: (family?: 'flecha' | 'virote' | 'dardo', range = 6) => {
      rangedWeapon = family ? { family, range } : undefined;
      progress.equipamento.arma = family === 'virote' ? 'besta' : family === 'dardo' ? 'azagaia' : family ? 'arco' : 'espada';
    },
    setBlocked: (tile: Tile) => { blocked.add(`${tile.x},${tile.y}`); },
    setSelectedAmmo: (id: keyof typeof ammunition | null) => { selectedAmmo = id; },
    setMoving: (value: boolean) => { moving = value; },
    setUiBlocked: (value: boolean) => { uiBlocked = value; },
    setTransitioning: (value: boolean) => { transitioning = value; },
    setFlying: (value: boolean) => { flying = value; },
    setInvulnerableUntil: (value: number) => { invulnerableUntil = value; }
  };
}

describe('PlayerCombat: fila, recarga e alvo', () => {
  it('consome a fila ao iniciar, aplica recarga compartilhada e expira no limite do buffer', () => {
    const f = fixture();
    f.combat.queueAttack();
    expect(f.combat.hasReadyAttack(0)).toBe(true);
    expect(f.combat.processQueuedAttack(0)).toBe(true);
    expect(f.combat.attackCooldown.remaining).toBe(500);

    f.setNow(200);
    f.combat.queueAttack();
    expect(f.combat.hasReadyAttack(500)).toBe(false);
    expect(f.combat.processQueuedAttack(500)).toBe(false);
    f.setNow(500);
    f.combat.queueAttack();
    expect(f.combat.hasReadyAttack(500 + movimento.controlBuffer)).toBe(true);
    expect(f.combat.hasReadyAttack(501 + movimento.controlBuffer)).toBe(false);
  });

  it('seleciona o alvo clicado alcançável, vira para ele e acerta no quadro de impacto', () => {
    const f = fixture();
    f.combat.pointerAttack({ x: 32, y: 0 } as Phaser.Input.Pointer, [f.enemy.sprite]);
    expect(f.combat.processQueuedAttack(0)).toBe(true);
    expect(f.combat.attack?.direction).toBe(Direction.RIGHT);
    f.combat.updateAttack(weaponArt.espada.tempos[2]);
    expect(f.host.damageMonster).toHaveBeenCalledWith(f.enemy, 11, 'ataque-jogador-acerto');
  });

  it.each([true, false])('seleciona o som de impacto conforme crítico: %s', critico => {
    const f = fixture();
    f.host.rollDamage = () => ({ dano: 10, critico });
    f.combat.queueAttack({ x: 1, y: 0 }, f.enemy);
    f.combat.processQueuedAttack(0);
    expect(f.host.damageMonster).not.toHaveBeenCalled();
    f.combat.updateAttack(weaponArt.espada.tempos[2]);
    if (critico) expect(f.host.damageMonster).toHaveBeenCalledWith(f.enemy, 11, 'impacto-critico');
    else expect(f.host.damageMonster).toHaveBeenCalledWith(f.enemy, 11, 'ataque-jogador-acerto');
  });

  it('não acerta um alvo clicado fora de alcance', () => {
    const f = fixture();
    f.combat.queueAttack({ x: 7, y: 0 }, f.enemy);
    f.monsters.set(f.enemy.id, { monster: f.enemy, tile: { x: 7, y: 0 } });
    f.combat.processQueuedAttack(0);
    f.combat.updateAttack(weaponArt.espada.tempos[2]);
    expect(f.host.damageMonster).not.toHaveBeenCalled();
    expect(f.host.playCombat).toHaveBeenCalledWith('ataque-jogador-normal');
  });

  it.each(['esqueleto', 'boneco-treino'] as const)('usa o som normal no alvo %s', species => {
    const f = fixture();
    const enemy = new Monster('alvo', species, f.enemy.sprite, { x: 1, y: 0 });
    f.monsters.set(enemy.id, { monster: enemy, tile: { x: 1, y: 0 } });
    f.combat.queueAttack({ x: 1, y: 0 }, enemy);
    f.combat.processQueuedAttack(0);
    f.combat.updateAttack(weaponArt.espada.tempos[2]);
    expect(f.host.damageMonster).toHaveBeenCalledWith(enemy, 11, 'ataque-jogador-normal');
  });

  it('usa o som normal quando o alvo não recebe dano', () => {
    const f = fixture();
    f.host.damageMonster = vi.fn(() => 0);
    f.combat.queueAttack({ x: 1, y: 0 }, f.enemy);
    f.combat.processQueuedAttack(0);
    f.combat.updateAttack(weaponArt.espada.tempos[2]);
    expect(f.host.playCombat).toHaveBeenCalledWith('ataque-jogador-normal');
  });
});

describe('PlayerCombat: habilidades e disparos', () => {
  it('gasta mana apenas ao iniciar habilidade válida e respeita recarga, bloqueio e movimento', () => {
    const f = fixture();
    f.setTarget(f.enemy);
    f.combat.useAbility(0);
    expect(f.progress.mana).toBe(19);
    expect(f.combat.attack).toBeDefined();
    f.combat.useAbility(0);
    expect(f.progress.mana).toBe(19);

    const blocked = fixture();
    blocked.setTarget(blocked.enemy);
    blocked.setUiBlocked(true);
    blocked.combat.useAbility(0);
    expect(blocked.progress.mana).toBe(24);

    const moving = fixture();
    moving.setTarget(moving.enemy);
    moving.setRangedWeapon('flecha');
    moving.setMoving(true);
    moving.combat.useAbility(0);
    expect(moving.progress.mana).toBe(24);

    const insufficient = fixture();
    insufficient.setTarget(insufficient.enemy);
    insufficient.progress.mana = 2;
    insufficient.combat.useAbility(0);
    expect(insufficient.progress.mana).toBe(2);
    expect(insufficient.combat.attack).toBeUndefined();

    const blockedShot = fixture();
    blockedShot.setTarget(blockedShot.enemy);
    blockedShot.monsters.set(blockedShot.enemy.id, { monster: blockedShot.enemy, tile: { x: 2, y: 0 } });
    blockedShot.setBlocked({ x: 1, y: 0 });
    blockedShot.combat.useAbility(1);
    expect(blockedShot.progress.mana).toBe(24);
  });

  it('consome munição no disparo e aplica bônus elemental no impacto', () => {
    const f = fixture();
    f.setRangedWeapon('flecha');
    f.setSelectedAmmo('fogo');
    f.progress.municao.fogo = 1;
    f.combat.queueAttack({ x: 1, y: 0 }, f.enemy);
    f.combat.processQueuedAttack(0);
    f.setNow(weaponArt.arco.tempos[2]);
    f.combat.updateAttack(weaponArt.arco.tempos[2]);
    expect(f.progress.municao.fogo).toBe(0);
    expect(f.host.save).toHaveBeenCalledOnce();
    expect(f.host.playCombat).toHaveBeenCalledWith('arco');
    f.tweens.at(-1)?.onComplete?.();
    expect(f.host.damageMonster).toHaveBeenCalledWith(f.enemy, 17, 'impacto-fogo');
  });

  it('aplica veneno em dano atrasado e gelo com lentidão temporária', () => {
    const poison = fixture();
    poison.setRangedWeapon('flecha');
    poison.setSelectedAmmo('veneno');
    poison.progress.municao.veneno = 1;
    poison.combat.queueAttack({ x: 1, y: 0 }, poison.enemy);
    poison.combat.processQueuedAttack(0);
    poison.setNow(weaponArt.arco.tempos[2]);
    poison.combat.updateAttack(weaponArt.arco.tempos[2]);
    poison.tweens.at(-1)?.onComplete?.();
    expect(poison.delayed.some(event => event.delay === 650)).toBe(true);
    poison.delayed.find(event => event.delay === 650)?.callback();
    expect(poison.host.damageMonster).toHaveBeenLastCalledWith(poison.enemy, 6, 'impacto-veneno');

    const ice = fixture();
    ice.setRangedWeapon('flecha');
    ice.setSelectedAmmo('gelo');
    ice.progress.municao.gelo = 1;
    ice.combat.queueAttack({ x: 1, y: 0 }, ice.enemy);
    ice.combat.processQueuedAttack(0);
    ice.setNow(weaponArt.arco.tempos[2]);
    ice.combat.updateAttack(weaponArt.arco.tempos[2]);
    ice.tweens.at(-1)?.onComplete?.();
    expect(ice.speeds[0]).toBe(ice.enemy.stats.speed * 0.60);
    expect(ice.delayed.some(event => event.delay === 1800)).toBe(true);
    ice.delayed.find(event => event.delay === 1800)?.callback();
    expect(ice.speeds[1]).toBe(ice.enemy.stats.speed);
  });

  it('não executa o impacto depois que a cena entra em transição', () => {
    const f = fixture();
    f.combat.queueAttack({ x: 1, y: 0 }, f.enemy);
    f.combat.processQueuedAttack(0);
    f.setNow(weaponArt.espada.tempos[2]);
    f.setTransitioning(true);
    f.combat.updateAttack(weaponArt.espada.tempos[2]);
    expect(f.host.damageMonster).not.toHaveBeenCalled();
  });
});
