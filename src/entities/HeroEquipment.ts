import { ehArmaDeChefe } from '../config/arenas';
import { punhosArmasBoss } from '../config/spritesArmasBoss';
import type Phaser from 'phaser';
import { Direction } from 'grid-engine';
import { directionRow, shieldPose, visualWeapon, weaponPose, type WeaponArtId } from '../config/weaponArt';
import type { Progress } from '../systems/progress';
import { getItem } from '../config/items';
import { auraDaForja, auraFrame, auraFrameCount } from '../systems/SwordAura';
import { garethEspada, garethParado, garethSkin, maoGareth } from '../config/gareth';
import { espadaForjavel } from '../config/forja';
import type { HeroAttack } from '../systems/PlayerCombat';
import { anguloCorrida, centroGolpe, poseGolpe, texturaDoGolpe } from '../systems/SwordSwing';

export class HeroEquipment {
  private readonly armor: Phaser.GameObjects.Graphics;
  private readonly weapon: Phaser.GameObjects.Image;
  private readonly shield: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Image;

  constructor(private readonly scene: Phaser.Scene) {
    this.armor = scene.add.graphics();
    this.aura = scene.add.image(0, 0, 'mao-espada', 0).setOrigin(0).setVisible(false);
    this.shield = scene.add.image(0, 0, 'mao-escudo').setVisible(false);
    this.weapon = scene.add.image(0, 0, 'mao-espada', 0).setOrigin(0).setVisible(false);
  }

  hand(player: Phaser.GameObjects.Sprite, id: WeaponArtId, direction: Direction, frame: number) {
    const pose = player.texture.key === garethSkin
      ? maoGareth(id === 'espada' && frame >= 6 ? poseGolpe(direction, 2, 0).frame :
        frame >= 6 ? garethParado(direction) : Number(player.frame.name))
      : weaponPose(id, direction, frame);
    return {
      x: Math.floor(player.x) - player.displayOriginX + pose.x,
      y: Math.floor(player.y) - player.displayOriginY + pose.y
    };
  }

  update(player: Phaser.GameObjects.Sprite, equipment: Progress['equipamento'], direction: Direction,
    attack?: HeroAttack, espadaEmChamas = false, nivel?: number, playTime = 0): void {
    const x = Math.floor(player.x) - player.displayOriginX;
    const y = Math.floor(player.y) - player.displayOriginY;
    const facing = attack?.direction ?? direction;
    const back = facing === Direction.UP;
    const left = facing === Direction.LEFT;
    const front = facing === Direction.DOWN;
    const mao = player.texture.key === garethSkin ? maoGareth(Number(player.frame.name)) : undefined;
    const step = attack ? 0 : mao?.quadro ?? Number(player.frame.name) % 6;
    const depth = player.depth;
    const id = attack ? attack.weapon : visualWeapon(equipment.arma ?? undefined);
    const frame = attack ? 6 + attack.phase : step % 6;

    this.armor.setPosition(x, y).setDepth(depth + 0.01).setAlpha(player.alpha).clear();
    this.drawArmor(equipment, front, left, back, step);

    const showWeapon = Boolean(id && !(id === 'azagaia' && attack?.phase === 2));
    this.weapon.setVisible(showWeapon);
    const aura = id ? getItem(id)?.aura : undefined;
    const reliquia = ehArmaDeChefe(equipment.arma) ? equipment.arma : undefined;
    const forjada = equipment.arma === espadaForjavel && id === 'espada' && mao;
    this.aura.setVisible(Boolean(showWeapon && !reliquia && (aura || forjada)));
    if (reliquia && mao && showWeapon) {
      const [punhoX, punhoY] = punhosArmasBoss[reliquia][mao.direcao];
      const angulo = attack ? poseGolpe(facing, attack.phase, playTime - attack.start).angulo :
        anguloCorrida(mao.direcao, mao.quadro);
      this.weapon.setTexture(`reliquia-${reliquia}`, mao.direcao).setOrigin(punhoX / 64, punhoY / 64)
        .setPosition(x + mao.x, y + mao.y).setAngle(angulo).setDepth(depth + (mao.atras ? -0.04 : 0.03))
        .setAlpha(player.alpha);
      if (espadaEmChamas) this.weapon.setTint(0xffa35b);
      else this.weapon.clearTint();
    } else if (id && showWeapon) {
      this.weapon.setOrigin(0).setAngle(0);
      const pose = weaponPose(id, facing, frame);
      const poseFrame = directionRow(facing) * 10 + frame;
      const portrait = id === 'espada' && mao;
      const angulo = !portrait ? 0 : attack ? poseGolpe(facing, attack.phase, playTime - attack.start).angulo :
        anguloCorrida(portrait.direcao, portrait.quadro);
      const origemX = !portrait ? pose.x : angulo ? centroGolpe : portrait.punhoX;
      const origemY = !portrait ? pose.y : angulo ? centroGolpe : portrait.punhoY;
      const deslocX = mao ? mao.x - origemX : 0;
      const deslocY = mao ? mao.y - origemY : 0;
      const weaponDepth = depth + ((mao?.atras ?? pose.atras) ? -0.04 : 0.03);
      const aplicarPose = (image: Phaser.GameObjects.Image, key: string, quadro: number, camada: number) => {
        if (portrait && angulo) {
          image.setTexture(texturaDoGolpe(this.scene, key, quadro, portrait.punhoX, portrait.punhoY, angulo));
        } else image.setTexture(key, quadro);
        image.setPosition(x + deslocX, y + deslocY).setDepth(camada).setAlpha(player.alpha);
      };
      aplicarPose(this.weapon, portrait ? garethEspada : `mao-${id}`, portrait ? portrait.direcao : poseFrame, weaponDepth);
      if (espadaEmChamas) {
        const chama = Math.sin(this.scene.time.now / 75);
        this.weapon.setTint(chama > 0 ? 0xffa35b : 0xff7745);
      } else this.weapon.clearTint();
      if (forjada) {
        const efeito = auraDaForja(this.scene, nivel, forjada.direcao, attack?.phase === 2);
        aplicarPose(this.aura, efeito.key, efeito.frame, weaponDepth - 0.005);
      } else if (aura) {
        // A aura fica logo atrás da lâmina e acompanha a pose e o tempo da cena.
        this.aura.setTexture(`aura-${id}`, poseFrame * auraFrameCount + auraFrame(aura, this.scene.time.now))
          .setPosition(x + deslocX, y + deslocY).setDepth(weaponDepth - 0.005).setAlpha(player.alpha);
      }
    }

    this.shield.setVisible(Boolean(equipment.escudo));
    if (equipment.escudo) {
      const pose = shieldPose(facing);
      this.shield.setPosition(x + pose.x, y + pose.y + (step % 3 === 1 ? 1 : 0))
        .setDepth(depth + (pose.behind ? -0.02 : 0.02)).setAlpha(player.alpha);
    }
  }

  private drawArmor(equipment: Progress['equipamento'], front: boolean, left: boolean, back: boolean, step: number): void {
    const headX = front ? 35 : left ? 33 : back ? 33 : 30;
    const bob = step % 3 === 1 ? 1 : 0;
    if (equipment.elmo) {
      this.armor.fillStyle(0x29364c).fillRect(headX - 5, 10 + bob, 11, 8);
      this.armor.fillStyle(0xb68c56).fillRect(headX - 4, 11 + bob, 9, 3);
      this.armor.fillStyle(0xf7e3bc).fillRect(headX - 3, 10 + bob, 7, 1);
      this.armor.fillStyle(0x91a9b7).fillRect(headX - 3, 14 + bob, 7, 3);
    }
    if (equipment.armadura) {
      const chestX = headX - (front || back ? 6 : 4);
      const width = front || back ? 12 : 9;
      this.armor.fillStyle(0x29364c).fillRect(chestX - 1, 21 + bob, width + 2, 13);
      this.armor.fillStyle(0x536a80).fillRect(chestX, 22 + bob, width, 10);
      this.armor.fillStyle(0xdce6e9).fillRect(chestX + 1, 23 + bob, width - 2, 2);
      this.armor.fillStyle(0x29364c).fillRect(chestX + 1, 29 + bob, width - 2, 3);
    }
    if (equipment.calças) {
      const leg = front || back ? headX - 5 : headX - 3;
      this.armor.fillStyle(0x754236).fillRect(leg, 37 + bob, 4, 7).fillRect(leg + 7, 38 - bob, 4, 6);
      this.armor.fillStyle(0xa66c48).fillRect(leg, 38 + bob, 2, 4).fillRect(leg + 7, 39 - bob, 2, 3);
    }
    if (equipment.botas) {
      const foot = front || back ? headX - 6 : headX - 3;
      this.armor.fillStyle(0x51382b).fillRect(foot, 45 + bob, 5, 4).fillRect(foot + 8, 45 - bob, 5, 4);
      this.armor.fillStyle(0xdca76b).fillRect(foot, 45 + bob, 4, 1).fillRect(foot + 8, 45 - bob, 4, 1);
    }
  }
}
