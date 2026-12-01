import type { ArmaDeChefe } from './arenas';

/** Punhos nas poses de 64 px, na ordem das oito direções de Gareth. */
export const punhosArmasBoss: Record<ArmaDeChefe, readonly (readonly [number, number])[]> = {
  'lamento-floresta': [[43, 32], [43, 38], [28, 42], [16, 35], [16, 32], [23, 28], [32, 23], [45, 28]],
  'chama-abismo': [[38, 51], [36, 52], [22, 52], [16, 43], [23, 47], [20, 40], [36, 26], [43, 45]],
  'adaga-sonho': [[32, 16], [33, 17], [36, 15], [34, 16], [31, 16], [34, 16], [27, 16], [28, 16]]
};
