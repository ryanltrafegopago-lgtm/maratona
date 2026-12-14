// Convite para pôr o app na tela de início, mostrado só quando ele está aberto como site.
import { h } from './tela.js';

const CH_DISPENSOU = 'maratona.convite-dispensado';
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const agente = navigator.userAgent;
// O iPad se apresenta como Mac, mas tem tela de toque.
const ehIphone = /iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && navigator.maxTouchPoints > 1);

// O Chrome avisa quando dá para instalar com um toque.
let pedidoDoNavegador = null;
let atualizar = () => {};
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoDoNavegador = e; atualizar(); });
addEventListener('appinstalled', () => { pedidoDoNavegador = null; atualizar(); });

export function convite({ dispensavel }) {
  const caixa = h('div');
  atualizar = () => {
    const ehCelular = matchMedia('(pointer: coarse)').matches;
    const esconder = instalado() || (dispensavel && (!ehCelular || localStorage.getItem(CH_DISPENSOU)));
    caixa.replaceChildren(...(esconder ? [] : [cartao()]));
  };
  const dispensar = () => { localStorage.setItem(CH_DISPENSOU, '1'); atualizar(); };

  const cartao = () => h('section', { class: 'cartao claro instalar' },
    h('h2', {}, 'Coloque na tela de início'),
    pedidoDoNavegador
      ? h('p', {}, 'O app abre em tela cheia e funciona sem internet.')
      : h('ol', {}, (ehIphone
        ? ['No Safari, abra o menu ao lado do endereço e toque em Compartilhar.', 'Toque em Ver Mais e em Adicionar à Tela de Início.', 'Abra pelo ícone novo e só então registre seus treinos: o app instalado começa zerado.']
        : ['No Chrome do celular, abra o menu ⋮.', 'Escolha Adicionar à tela inicial.', 'Abra pelo ícone novo.']).map((p) => h('li', {}, p))),
    pedidoDoNavegador && h('button', { class: 'botao', type: 'button', onclick: async () => {
      const pedido = pedidoDoNavegador;
      pedidoDoNavegador = null; // o navegador só aceita usar cada pedido uma vez
      await pedido.prompt();
      atualizar();
    } }, 'Instalar'),
    dispensavel && h('button', { class: 'botao leve', type: 'button', onclick: dispensar }, 'Agora não'));

  atualizar();
  return caixa;
}
