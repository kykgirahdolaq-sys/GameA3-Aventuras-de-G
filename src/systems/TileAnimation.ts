import type Phaser from 'phaser';

interface Frame {
  tileid: number;
  duration: number;
}

export class TileAnimation {
  private readonly animations = new Map<number, {
    frames: Frame[];
    tiles: Phaser.Tilemaps.Tile[];
    elapsed: number;
    frame: number;
    duration: number;
  }>();

  constructor(private readonly tileset: Phaser.Tilemaps.Tileset, layers: Phaser.Tilemaps.TilemapLayer[]) {
    const data = tileset.tileData as Record<number, { animation?: Frame[] }>;
    for (const [index, { animation }] of Object.entries(data)) {
      if (!animation?.length) continue;
      this.animations.set(Number(index) + tileset.firstgid, {
        frames: animation, frame: 0, elapsed: 0, tiles: [],
        duration: animation.reduce((sum, frame) => sum + frame.duration, 0)
      });
    }
    for (const layer of layers) {
      layer.forEachTile(tile => {
        const animation = this.animations.get(tile.index);
        if (animation) {
          animation.tiles.push(tile);
          tile.index = tileset.firstgid + animation.frames[0].tileid;
        }
      });
    }
  }

  update(delta: number): void {
    for (const animation of this.animations.values()) {
      animation.elapsed = (animation.elapsed + delta) % animation.duration;
      let remaining = animation.elapsed;
      const frame = animation.frames.findIndex(({ duration }) => {
        remaining -= duration;
        return remaining < 0;
      });
      if (frame === animation.frame || frame < 0) continue;
      for (const tile of animation.tiles) tile.index = this.tileset.firstgid + animation.frames[frame].tileid;
      animation.frame = frame;
    }
  }
}
