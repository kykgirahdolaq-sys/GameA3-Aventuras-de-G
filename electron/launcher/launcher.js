'use strict';
const $ = (id) => document.getElementById(id);

function aplicar(estado) {
  if (!estado) return;
  document.body.dataset.fase = estado.fase;
  $('versao').textContent = estado.versao ? `v${estado.versao}` : '';
  $('mensagem').textContent = estado.mensagem || '\u00a0';
  $('btn-atualizar').disabled = !!(estado.jogoAberto || estado.ocupado);
  $('btn-jogar').disabled = !!estado.ocupado;
}

$('btn-atualizar').addEventListener('click', () => window.launcher.atualizar().then(aplicar));
$('btn-jogar').addEventListener('click', () => {
  window.launcher.jogar().then((r) => {
    if (r && !r.ok && r.mensagem) $('mensagem').textContent = r.mensagem;
  });
});
window.launcher.aoMudarEstado(aplicar);
window.launcher.info().then(aplicar);
