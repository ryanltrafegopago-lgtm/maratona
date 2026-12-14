// Leva um pedido pronto para o app ou site do Claude, onde eu já tenho conta. Não usa a chave da API.
export async function levarAoClaude(texto) {
  if (!navigator.onLine) throw new Error('Você está sem internet. Tente de novo quando a conexão voltar.');
  // As duas ações saem no mesmo toque: depois de uma espera, o navegador pode bloquear a janela nova.
  const copia = navigator.clipboard?.writeText(texto) ?? Promise.reject();
  window.open('https://claude.ai/new', '_blank', 'noopener');
  await copia.catch(() => { throw new Error('O celular não deixou copiar o pedido. Toque no botão de novo.'); });
}
