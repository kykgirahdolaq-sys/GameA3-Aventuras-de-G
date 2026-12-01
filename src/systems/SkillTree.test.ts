import { describe, expect, it } from 'vitest';
import { idsCaminhos, obterSkill, skills, type Skill } from '../config/skillTree';
import { carregarArvore, aprenderSkill, equiparAtiva, hibridaDaArvore, novaArvore, pontosDeSkill, progressoArvore } from './SkillTree';

const node = (id: string) => obterSkill(id) as Skill;
const guerreiro = (grupo: Skill['grupo']) => skills.filter(skill => skill.caminho === 'guerreiro' && skill.grupo === grupo);
const nivel = 30;

describe('árvore de habilidades', () => {
  it('oferece sete ativas base e evoluções com três ativas, quatro passivas e três ultimates', () => {
    expect(idsCaminhos).toHaveLength(5);
    expect(new Set(skills.map(skill => skill.id)).size).toBe(skills.length);
    for (const caminho of idsCaminhos) {
      const doCaminho = skills.filter(skill => skill.caminho === caminho);
      expect(doCaminho.filter(skill => skill.grupo === 'base')).toHaveLength(7);
      expect(doCaminho.filter(skill => skill.grupo === 'evolucao')).toHaveLength(3);
      expect(doCaminho.filter(skill => skill.grupo === 'passiva')).toHaveLength(4);
      expect(doCaminho.filter(skill => skill.grupo === 'ultimate')).toHaveLength(3);
      expect(doCaminho.filter(skill => skill.grupo === 'hibrida')).toHaveLength(4);
    }
  });

  it('desbloqueia exatamente nos marcos 4, 6, 8 e 10', () => {
    const arvore = novaArvore('guerreiro');
    const bases = guerreiro('base');
    const evoluidas = guerreiro('evolucao');
    const passiva = guerreiro('passiva')[0];
    const ultimate = guerreiro('ultimate')[0];
    const hibrida = node('guerreiro/hibrida/mago');
    const aprender = (...nos: Skill[]) => nos.forEach(skill => expect(aprenderSkill(arvore, nivel, skill)).toBeNull());

    aprender(...bases.slice(0, 3), node('mago/base/1'));
    expect(aprenderSkill(arvore, nivel, evoluidas[0])).toMatch(/4 ativas base/);
    aprender(bases[3], evoluidas[0]);
    expect(aprenderSkill(arvore, nivel, passiva)).toMatch(/6 ativas/);
    aprender(evoluidas[1], passiva, bases[4]);
    expect(aprenderSkill(arvore, nivel, hibrida)).toMatch(/8 ativas/);
    aprender(evoluidas[2], hibrida, bases[5]);
    expect(aprenderSkill(arvore, nivel, ultimate)).toMatch(/10 ativas/);
    aprender(bases[6], ultimate);
    expect(arvore.ultimate).toBe(ultimate.id);
    expect(progressoArvore(arvore)).toEqual({ base: 7, ativas: 10 });
    expect(pontosDeSkill(arvore, nivel)).toBe(15);
  });

  it('limita ativas, passivas e híbridas externas separadamente', () => {
    const arvore = novaArvore('guerreiro');
    for (const skill of guerreiro('base')) expect(aprenderSkill(arvore, nivel, skill)).toBeNull();
    expect(aprenderSkill(arvore, nivel, node('mago/base/1'))).toBeNull();
    expect(aprenderSkill(arvore, nivel, node('bruxo/evolucao/1'))).toMatch(/1 ativa/);
    expect(aprenderSkill(arvore, nivel, node('ladino/passiva/1'))).toBeNull();
    expect(aprenderSkill(arvore, nivel, node('bruxo/passiva/1'))).toMatch(/passiva externa/);
    expect(aprenderSkill(arvore, nivel, node('mago/ultimate/1'))).toMatch(/exclusivas do caminho principal/);
    expect(aprenderSkill(arvore, nivel, guerreiro('evolucao')[0])).toBeNull();
    expect(aprenderSkill(arvore, nivel, node('mago/hibrida/guerreiro'))).toMatch(/Exclusiva de Mago/);
    expect(aprenderSkill(arvore, nivel, node('guerreiro/hibrida/mago'))).toBeNull();
    expect(aprenderSkill(arvore, nivel, node('guerreiro/hibrida/ladino'))).toMatch(/já escolheu/);
    expect(hibridaDaArvore(arvore)?.nome).toBe('Forja Ígnea');
  });

  it('reconstrói a árvore, rejeita compras e atalhos inválidos e migra saves antigos', () => {
    expect(carregarArvore(undefined, 8)).toEqual(novaArvore());
    expect(pontosDeSkill(carregarArvore(undefined, 8), 8)).toBe(8);
    const arvore = carregarArvore({
      principal: 'mago',
      aprendidas: ['mago/ultimate/1', 'mago/base/1', 'mago/base/1', 'mago/base/2', 'mago/base/3'],
      ativas: ['mago/ultimate/1', 'mago/base/1', 'mago/base/1', 'mago/base/2'],
      ultimate: 'mago/ultimate/1', passivas: ['mago/passiva/1']
    }, 2);
    expect(arvore).toEqual({
      principal: 'mago', aprendidas: ['mago/base/1', 'mago/base/2'],
      ativas: [null, 'mago/base/1', null, 'mago/base/2'], passivas: [], ultimate: null
    });
    expect(equiparAtiva(arvore, 'mago/base/1', 3)).toBe(true);
    expect(arvore.ativas).toEqual([null, 'mago/base/2', null, 'mago/base/1']);
    expect(carregarArvore(JSON.parse(JSON.stringify(arvore)), 2)).toEqual(arvore);
  });
});
