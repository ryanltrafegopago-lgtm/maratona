// Onde o app está aberto. O mesmo código roda em dois lugares:
// - no site (GitHub Pages), instalado na tela de início: registros no celular, funciona sem internet;
// - dentro do Claude, como artefato: registros na conta do Claude, e o Claude responde sem chave.
// A página de entrada do Claude marca <html data-casa="claude">.
export const NO_CLAUDE = globalThis.document?.documentElement.dataset.casa === 'claude';

// Recursos do Claude (db, user, sample, downloads). Fora dele, ou se o Claude negar, dá null.
export function recurso(nome) {
  if (!NO_CLAUDE || typeof window.claude?.use !== 'function') return Promise.resolve(null);
  return window.claude.use(nome).catch(() => null);
}
