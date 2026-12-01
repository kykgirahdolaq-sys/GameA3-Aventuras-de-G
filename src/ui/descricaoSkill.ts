import { bonusPassivos, type Skill } from '../config/skillTree';
import { efeitoDaTecnica } from '../systems/ClassCombat';
import { tecnica } from '../systems/SkillTree';

const numero = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const pct = (n: number) => `${Math.round(100 * n)}%`;

export function descricaoSkill(skill: Skill, hibrida?: string): string {
  if (skill.grupo === 'passiva') return `${bonusPassivos[skill.bonus]} em ${pct(skill.valor)}.`;
  if (skill.efeito === null) return 'Magias ofensivas do Mago passam a atingir no corpo a corpo e causam +35% de dano.';
  const ativa = tecnica(skill.id);
  if (!ativa) return '';
  const e = efeitoDaTecnica(ativa, hibrida);
  const partes = [`${e.mana} mana · ${numero(e.recarga)} s`];
  if (e.poder) partes.push(`Dano ${numero(e.poder)}× · ${e.alcance ? `até ${e.alcance} casas` : 'ao redor do herói'}`);
  if (e.raio) partes.push(`Área de ${e.raio} ${e.raio === 1 ? 'casa' : 'casas'}`);
  if (e.tipo === 'arco' && e.poder > 0) partes.push('Requer arco ou besta e 1 munição');
  if (e.cura) partes.push(`Cura ${pct(e.cura)} da vida máxima`);
  if (e.escudo) partes.push(`Escudo de ${pct(e.escudo)} da vida por 7 s`);
  if (e.dreno) partes.push(`Recupera ${pct(e.dreno)} do dano causado`);
  if (e.lentidao) partes.push(`Desacelera por ${numero(e.lentidao)} s`);
  if (e.furtividade) partes.push(`Invisível por ${numero(e.furtividade)} s`);
  if (e.forja) partes.push(`Espada em chamas por ${numero(e.forja)} s. +40% ao dano com ela`);
  return partes.join('\n');
}
