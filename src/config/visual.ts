import type { MapId } from './world';

export interface Visual {
  border: string;
  light: number;
  radius: number;
  lightColor: number;
  color: number;
  density: number;
  drift: number;
  rise: number;
  haze: number;
  shake: number;
}

export const visual = {
  cidade: { border: '#131f24', light: 0.16, radius: 80, lightColor: 0xffc779, color: 0xf7e3bc, density: 88, drift: 5, rise: -4, haze: 0.03, shake: 0.002 },
  ruinas: { border: '#161827', light: 0.23, radius: 115, lightColor: 0xffad57, color: 0x91d5c1, density: 105, drift: -6, rise: 3, haze: 0.09, shake: 0.003 },
  cume: { border: '#321928', light: 0.22, radius: 127, lightColor: 0xeb6940, color: 0xffad57, density: 145, drift: 21, rise: -15, haze: 0.08, shake: 0.004 },
  sonho: { border: '#15132c', light: 0.21, radius: 118, lightColor: 0x9588e2, color: 0xd8c7ff, density: 125, drift: -9, rise: -8, haze: 0.13, shake: 0.003 }
} satisfies Record<MapId, Visual>;
