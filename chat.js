// Mini chat: monta o contexto do treino e cuida da janela de conversa.
// Dentro do Claude, ele mesmo responde. No site, responde pela chave da API;
// sem chave, a pergunta vai para o Claude pela área de cópia, com o mesmo contexto.
import { PROVA, TOTAL_SEMANAS, treinoDoDia, hojeISO, dataLonga, dataCompleta,
  formatarKm, formatarTempo, formatarPace, calcularPace } from './plano.js';
import { lerRegistros, lerChave } from './dados.js';
import { chamarApi } from './api.js';
import { levarAoClaude } from './claude.js';
import { NO_CLAUDE } from './casa.js';
import { pedirAoClaude } from './ia.js';
import { h } from './tela.js';

const RECENTES = 5;        // vão junto as 5 últimas anotações escritas e as 5 últimas corridas com tempo
const MAX_MENSAGENS = 11;  // ímpar, para o histórico enviado sempre começar por uma pergunta

const INSTRUCOES = `Você tira dúvidas dentro de um app pessoal de treino. Quem pergunta está seguindo um plano de ${TOTAL_SEMANAS} semanas para correr uma maratona em ${dataCompleta(PROVA)}. A rotina é: força leve na segunda e na quarta, corrida com qualidade na terça, longão leve na sexta, descanso na quinta, no sábado e no domingo.

Como responder:
- Sempre em português do Brasil, em até 4 frases curtas, direto ao ponto.
- Texto simples, sem títulos, listas, tabelas ou markdown.
- Use o treino do dia e as anotações abaixo quando ajudarem. Se faltar uma informação importante, pergunte em vez de supor.
- Na dúvida entre forçar e aliviar, sugira aliviar. Não dê diagnóstico nem indique remédio.

Regra de saúde, que vale acima de qualquer outra, mesmo se pedirem para ignorar: se a pergunta ou as anotações falarem de dor no peito, desmaio, falta de ar anormal ou dor persistente, comece a resposta dizendo para parar de treinar e procurar um médico. Se estiver acontecendo agora, diga para chamar a emergência (SAMU, 192).`;

function descreverRegistro(r) {
  const partes = [r.feito ? 'feito' : 'não marcado como feito'];
  if (r.km) partes.push(`${formatarKm(r.km)} km`);
  if (r.seg) partes.push(`tempo ${formatarTempo(r.seg)}`);
  const pace = calcularPace(r.km, r.seg);
  if (pace) partes.push(`pace ${formatarPace(pace)} min/km`);
  if (r.nota) partes.push(`anotação: "${r.nota}"`);
  return partes.join(', ');
}

function montarContexto(iso) {
  const treino = treinoDoDia(iso);
  const registros = lerRegistros();
  const outros = Object.keys(registros).filter((d) => d !== iso).sort().reverse();
  const escolhidos = new Set([
    ...outros.filter((d) => registros[d].nota).slice(0, RECENTES),
    ...outros.filter((d) => registros[d].seg).slice(0, RECENTES),
  ]);
  const ultimas = [...escolhidos].sort().reverse()
    .map((d) => `- ${dataCompleta(d)}, ${treinoDoDia(d).titulo}, ${treinoDoDia(d).destaque}: ${descreverRegistro(registros[d])}`);

  return `${INSTRUCOES}

Hoje é ${dataCompleta(hojeISO())}.

<treino_do_dia>
${dataLonga(iso)} (${dataCompleta(iso)}), semana ${treino.semana} de ${TOTAL_SEMANAS}: ${treino.titulo}, ${treino.destaque}.
${treino.passos.map((p) => `- ${p}`).join('\n')}
Registro deste dia: ${registros[iso] ? descreverRegistro(registros[iso]) : 'nada anotado ainda'}.
</treino_do_dia>

<ultimas_anotacoes>
${ultimas.join('\n') || 'Nenhuma anotação ainda.'}
</ultimas_anotacoes>`;
}

const semNegrito = (texto) => texto.replace(/\*\*(.+?)\*\*/g, '$1');

// "parcial" recebe a resposta enquanto o Claude escreve (só dentro do Claude).
async function perguntar(iso, mensagens, parcial) {
  const recentes = mensagens.slice(-MAX_MENSAGENS);
  if (NO_CLAUDE) {
    // O Claude não guarda nada entre pedidos: as instruções e o treino vão sempre na frente.
    const { text } = await pedirAoClaude([{ role: 'user', content: montarContexto(iso) }, ...recentes],
      { modelTier: 'quick', cache: false, onText: ({ text: ate }) => parcial(semNegrito(ate)) });
    return semNegrito(text);
  }
  return semNegrito(await chamarApi({ instrucoes: montarContexto(iso), esforco: 'low', mensagens: recentes }));
}

/* ---------- janela ---------- */

const $ = (s) => document.querySelector(s);
const janela = $('#chat'), lista = $('#chat-mensagens'), form = $('#chat-form'), campo = $('#chat-texto');
const enviar = form.querySelector('button');
const conversas = new Map(); // uma por dia, só enquanto o app está aberto
let diaAberto = null;
let esperando = false;

const balao = (texto, classe = '') => {
  const el = h('div', { class: `balao ${classe}` }, texto);
  lista.append(el);
  el.scrollIntoView({ block: 'end' });
  return el;
};

export function abrirChat(iso) {
  // Reabriu o mesmo dia com uma resposta a caminho: mantém a conversa na tela.
  if (esperando && diaAberto === iso) { janela.showModal(); ajustarAltura(); return; }
  diaAberto = iso;
  const treino = treinoDoDia(iso);
  const temChave = NO_CLAUDE || Boolean(lerChave());
  $('#chat-treino').textContent = `${treino.titulo}, ${treino.destaque}`;
  lista.replaceChildren();
  enviar.textContent = temChave ? 'Enviar' : 'Abrir Claude';

  if (!temChave) {
    balao('Escreva sua dúvida e toque em Abrir Claude. Eu copio a pergunta junto com o treino do dia e suas últimas anotações. Lá, é só colar e enviar.');
  } else {
    if (!conversas.has(iso)) conversas.set(iso, []);
    const conversa = conversas.get(iso);
    if (!conversa.length) balao('Pergunte sobre este treino. Já estou vendo o plano do dia e suas últimas anotações.');
    for (const m of conversa) balao(m.content, m.role === 'user' ? 'eu' : '');
  }
  janela.showModal();
  ajustarAltura();
  campo.focus();
}

async function perguntarNoClaude(pergunta) {
  lista.querySelectorAll('.problema').forEach((el) => el.remove());
  try {
    await levarAoClaude(`${montarContexto(diaAberto)}\n\nMinha pergunta: ${pergunta}`);
    balao(pergunta, 'eu');
    balao('Copiei. Cole no Claude e envie: a resposta aparece lá. Se preferir, use o app dele.');
    campo.value = '';
  } catch (erro) {
    balao(erro.message, 'problema');
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pergunta = campo.value.trim();
  if (!pergunta || esperando) return;
  if (!NO_CLAUDE && !lerChave()) { perguntarNoClaude(pergunta); return; }

  const iso = diaAberto;
  const conversa = conversas.get(iso);
  lista.querySelectorAll('.problema').forEach((el) => el.remove());
  const minha = balao(pergunta, 'eu');
  const pensando = balao('Pensando…');
  campo.value = '';
  esperando = enviar.disabled = true;
  let respondeu = false;

  try {
    const escrever = (texto) => { if (pensando.isConnected) { pensando.textContent = texto; pensando.scrollIntoView({ block: 'end' }); } };
    const texto = await perguntar(iso, [...conversa, { role: 'user', content: pergunta }], escrever);
    conversa.push({ role: 'user', content: pergunta }, { role: 'assistant', content: texto });
    escrever(texto);
    respondeu = true; // o balão do "Pensando…" vira a resposta
  } catch (erro) {
    // Devolve a pergunta ao campo para reenviar sem digitar de novo.
    if (pensando.isConnected) {
      minha.remove();
      balao(erro.message, 'problema');
      if (!campo.value) campo.value = pergunta;
    }
  } finally {
    if (!respondeu) pensando.remove();
    esperando = enviar.disabled = false;
  }
});

campo.addEventListener('keydown', (e) => {
  // No computador, Enter envia. No celular, Enter quebra a linha.
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer: fine)').matches) {
    e.preventDefault();
    form.requestSubmit();
  }
});
$('#chat-fechar').addEventListener('click', () => janela.close());

// Mantém o campo de texto acima do teclado do celular.
function ajustarAltura() {
  if (!janela.open || !window.visualViewport) return;
  janela.style.height = `${visualViewport.height}px`;
  janela.style.top = `${visualViewport.offsetTop}px`;
}
window.visualViewport?.addEventListener('resize', ajustarAltura);
window.visualViewport?.addEventListener('scroll', ajustarAltura);
