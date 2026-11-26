export type AmmoFamily = 'flecha' | 'virote' | 'dardo';

export interface RangedWeapon {
  family: AmmoFamily;
  range: number;
}

export const ammunition = {
  ferro: { name: 'Flecha de ferro', family: 'flecha', frame: 0, bonus: 0, pack: 12, price: 6 },
  fogo: { name: 'Flecha de fogo', family: 'flecha', frame: 1, bonus: 6, pack: 8, price: 12 },
  gelo: { name: 'Flecha de gelo', family: 'flecha', frame: 2, bonus: 2, pack: 8, price: 12 },
  veneno: { name: 'Flecha de veneno', family: 'flecha', frame: 3, bonus: 0, pack: 8, price: 12 },
  virote: { name: 'Virote de aço', family: 'virote', frame: 4, bonus: 3, pack: 10, price: 10 },
  dardo: { name: 'Dardo de arremesso', family: 'dardo', frame: 5, bonus: 2, pack: 10, price: 9 }
} as const;

export type AmmoId = keyof typeof ammunition;
export const ammoIds = Object.keys(ammunition) as AmmoId[];
export const ammoLimit = 999;
export const isAmmo = (value: unknown): value is AmmoId => typeof value === 'string' && Object.hasOwn(ammunition, value);
