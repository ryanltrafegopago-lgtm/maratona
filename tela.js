// Ajudantes para montar a tela. Textos entram sempre como texto, nunca como HTML.

function montar(el, props, filhos) {
  for (const [nome, valor] of Object.entries(props ?? {})) {
    if (valor == null || valor === false) continue;
    if (nome.startsWith('on')) el.addEventListener(nome.slice(2), valor);
    else el.setAttribute(nome, valor === true ? '' : valor);
  }
  el.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false));
  return el;
}

export const h = (tag, props, ...filhos) => montar(document.createElement(tag), props, filhos);
export const svg = (tag, props, ...filhos) =>
  montar(document.createElementNS('http://www.w3.org/2000/svg', tag), props, filhos);

let relogio;
export function avisar(texto) {
  const el = document.querySelector('#aviso');
  el.textContent = texto;
  el.classList.add('visivel');
  clearTimeout(relogio);
  relogio = setTimeout(() => el.classList.remove('visivel'), 3500);
}
