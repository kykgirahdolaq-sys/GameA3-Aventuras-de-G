import Phaser from 'phaser';
import { Direction } from 'grid-engine';
import type { Tile } from './progress';
import { consumiveis } from '../config/consumiveis';
import { movimento } from '../config/movimento';

const movementKeys: Record<string, Direction> = {
  UP: Direction.UP, W: Direction.UP, LEFT: Direction.LEFT, A: Direction.LEFT,
  DOWN: Direction.DOWN, S: Direction.DOWN, RIGHT: Direction.RIGHT, D: Direction.RIGHT
};
const movementEntries = Object.entries(movementKeys);
const teclasPocoes = Array.from({ length: consumiveis.atalhos }, (_, i) => `F${i + 1}`);
const keyNames = ['UP,DOWN,LEFT,RIGHT,W,A,S,D,E,ONE,TWO,THREE,FOUR,T,SPACE,SHIFT', ...teclasPocoes].join(',');
const walkSpeed = movimento.walkSpeed;

export interface HeroMovementHost {
  isPlaying(): boolean;
  isTransitioning(): boolean;
  isFlying(): boolean;
  isMoving(): boolean;
  isStepEndingAtPortal(): boolean;
  isUiBlockingMovement(): boolean;
  now(): number;
  isInsideMap(tile: Tile): boolean;
  facing(): Direction;
  tileInDirection(direction: Direction): Tile | undefined;
  canDodgeTo(tile: Tile): boolean;
  moveGrid(direction: Direction): void;
  setHeroSpeed(speed: number): void;
  moveFlight(tile: Tile, direction: Direction): void;
  hasReadyAttack(now: number): boolean;
  processQueuedAttack(now: number): boolean;
  clearQueuedAttack(): void;
  queueAttack(): void;
  pointerAttack(pointer: Phaser.Input.Pointer, hits: Phaser.GameObjects.GameObject[]): void;
  cycleAmmo(): void;
  interact(): void;
  useAbility(index: number): void;
  /** Poção do atalho `index` (F1–F3). */
  useConsumable(index: number): void;
  onDodge(): void;
  /** Recarga da esquiva em ms (cai com Agilidade; `stats.recargaEsquivaMs`). */
  dodgeCooldown(): number;
  onInputHidden(): void;
}

/** Mantém fila de movimento, esquiva e entrada do herói fora da cena do mundo. */
export class HeroMovement {
  private readonly keys: Record<string, Phaser.Input.Keyboard.Key>;
  private readonly keyListeners: Array<{ key: Phaser.Input.Keyboard.Key; down?: () => void; up?: () => void }> = [];
  private heldMovement: string[] = [];
  private ultimaPose?: Direction;
  private ultimoCardinal?: Direction;
  private estavaAndando = false;
  private pendingMove?: { direction: Direction; expires: number };
  private pendingDodge = 0;
  private nextDodge = 0;
  private nextFlight = 0;
  private evadeUntil = 0;
  private dashing = false;
  private destroyed = false;

  constructor(private readonly scene: Phaser.Scene, private readonly host: HeroMovementHost) {
    this.keys = scene.input.keyboard!.addKeys(keyNames, true) as Record<string, Phaser.Input.Keyboard.Key>;
    this.bindInput();
    scene.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.continueStep, this);
    scene.events.on(Phaser.Scenes.Events.PAUSE, this.resetInput, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    window.addEventListener('blur', this.resetInput);
  }

  get invulnerableUntil(): number { return this.evadeUntil; }

  get isDashing(): boolean { return this.dashing; }

  private bindInput(): void {
    for (const [keyName, direction] of movementEntries) {
      const key = this.keys[keyName];
      const down = () => {
        if (!this.canControl()) return;
        this.heldMovement = this.heldMovement.filter(held => held !== keyName);
        this.heldMovement.push(keyName);
        this.pendingMove = { direction, expires: this.host.now() + movimento.controlBuffer };
      };
      const up = () => { this.heldMovement = this.heldMovement.filter(held => held !== keyName); };
      key.on('down', down);
      key.on('up', up);
      this.keyListeners.push({ key, down, up });
    }
    this.bindDown('SPACE', () => this.host.queueAttack());
    this.bindDown('SHIFT', () => { this.pendingDodge = this.host.now() + movimento.controlBuffer; });
    this.bindDown('T', () => this.host.cycleAmmo());
    this.bindDown('E', () => this.host.interact());
    // Habilidades nas teclas 1–4; poções nas teclas F1–F3.
    ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((name, index) => this.bindDown(name, () => this.host.useAbility(index)));
    teclasPocoes.forEach((tecla, i) => this.bindDown(tecla, () => this.host.useConsumable(i)));
    this.scene.input.on('pointerdown', this.pointerDown, this);
  }

  private bindDown(keyName: string, run: () => void): void {
    const key = this.keys[keyName];
    const down = () => { if (this.canControl()) run(); };
    key.on('down', down);
    this.keyListeners.push({ key, down });
  }

  private pointerDown(pointer: Phaser.Input.Pointer, hits: Phaser.GameObjects.GameObject[]): void {
    if (pointer.button === 0 && this.canControl()) this.host.pointerAttack(pointer, hits);
  }

  private canControl(): boolean {
    return this.host.isPlaying() && !this.host.isTransitioning() && !this.host.isUiBlockingMovement();
  }

  private movementDirection(): Direction | undefined {
    const eixos = this.eixosSegurados();
    if (eixos) {
      const [vertical, horizontal] = eixos;
      return this.host.facing() === horizontal ? vertical : horizontal;
    }
    const now = this.host.now();
    if (this.pendingMove && this.pendingMove.expires >= now) return this.pendingMove.direction;
    const keyName = this.heldMovement.at(-1);
    return keyName && this.keys[keyName].isDown ? movementKeys[keyName] : undefined;
  }

  private eixosSegurados(): [Direction, Direction] | undefined {
    let vertical: Direction | undefined;
    let horizontal: Direction | undefined;
    for (const key of this.heldMovement) {
      if (!this.keys[key].isDown) continue;
      const direction = movementKeys[key];
      if (direction === Direction.UP || direction === Direction.DOWN) vertical = direction;
      else horizontal = direction;
    }
    return vertical && horizontal ? [vertical, horizontal] : undefined;
  }

  direcaoVisual(cardinal: Direction, andando: boolean): Direction {
    const eixos = andando && !this.dashing && this.canControl() ? this.eixosSegurados() : undefined;
    if (eixos) {
      const [vertical, horizontal] = eixos;
      this.ultimaPose = vertical === Direction.UP
        ? horizontal === Direction.LEFT ? Direction.UP_LEFT : Direction.UP_RIGHT
        : horizontal === Direction.LEFT ? Direction.DOWN_LEFT : Direction.DOWN_RIGHT;
    } else if (this.dashing || (andando && this.heldMovement.length) ||
        (!andando && !this.estavaAndando && cardinal !== this.ultimoCardinal)) {
      this.ultimaPose = cardinal;
    }
    // Soltar as duas teclas mantém a pose diagonal de repouso ao terminar o passo em grade.
    this.ultimoCardinal = cardinal;
    this.estavaAndando = andando;
    return this.ultimaPose ?? cardinal;
  }

  private continueStep(): void {
    if (!this.canControl() || this.host.isFlying() || this.host.isStepEndingAtPortal() || !this.host.isMoving()) return;
    const now = this.host.now();
    if (this.pendingDodge > now || this.host.hasReadyAttack(now)) return;
    const direction = this.movementDirection();
    // O Grid Engine aplica o impulso restante ao tile seguinte na divisa.
    if (direction) this.host.moveGrid(direction);
  }

  update(now: number): void {
    if (!this.canControl() || this.host.isMoving() || now < this.evadeUntil) return;
    const direction = this.movementDirection();
    if (this.pendingDodge > now) {
      this.pendingDodge = 0;
      if (this.dodge(direction ?? this.host.facing(), now)) {
        this.pendingMove = undefined;
        return;
      }
    }
    if (this.host.processQueuedAttack(now)) return;
    if (direction) {
      this.pendingMove = undefined;
      this.moveHero(direction, now);
    }
  }

  private dodge(direction: Direction, now: number): boolean {
    if (this.host.isFlying() || now < this.nextDodge) return false;
    const target = this.host.tileInDirection(direction);
    if (!target || !this.host.canDodgeTo(target)) return false;
    this.nextDodge = now + this.host.dodgeCooldown();
    this.evadeUntil = now + movimento.dodgeInvulnerability;
    this.dashing = true;
    this.host.setHeroSpeed(movimento.dodgeSpeed);
    this.host.moveGrid(direction);
    this.host.onDodge();
    return true;
  }

  stepStarted(facing: Direction): void {
    if (this.pendingMove?.direction === facing) this.pendingMove = undefined;
  }

  stepFinished(): void {
    if (this.dashing) this.finishDodge();
  }

  finishDodge(): void {
    if (!this.dashing) return;
    this.dashing = false;
    this.host.setHeroSpeed(walkSpeed);
  }

  private moveHero(direction: Direction, now: number): void {
    if (this.host.isMoving()) return;
    if (!this.host.isFlying()) {
      this.host.moveGrid(direction);
      return;
    }
    if (now < this.nextFlight) return;
    const tile = this.host.tileInDirection(direction);
    if (!tile || !this.host.isInsideMap(tile)) return;
    this.nextFlight = now + 64;
    this.host.moveFlight(tile, direction);
  }

  private resetInput = (): void => {
    Object.values(this.keys).forEach(key => key.reset());
    this.heldMovement = [];
    this.pendingMove = undefined;
    this.pendingDodge = 0;
    this.host.clearQueuedAttack();
    this.host.onInputHidden();
  };

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.resetInput();
    for (const { key, down, up } of this.keyListeners) {
      if (down) key.off('down', down);
      if (up) key.off('up', up);
    }
    this.keyListeners.length = 0;
    this.scene.input.off('pointerdown', this.pointerDown, this);
    this.scene.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.continueStep, this);
    this.scene.events.off(Phaser.Scenes.Events.PAUSE, this.resetInput, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    window.removeEventListener('blur', this.resetInput);
  }
}
