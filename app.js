import { DIAS, SEMANAS, TIPOS, INICIO, PROVA, TOTAL_SEMANAS, treinoDoDia, hojeISO, diasEntre,
  dataLonga, dataCurta, dataCompleta, formatarKm, formatarTempo, formatarPace, calcularPace } from './plano.js';
import { lerRegistros, gravar, situacao, lerChave, salvarChave, apagarChave,
  criarBackup, lerBackup, restaurarBackup, conectar, recarregar, gravarPendentes, quandoFalhar } from './dados.js';
import { h, svg, avisar } from './tela.js';
import { trilha, graficoLongao, graficoPace, diasAteProva } from './graficos.js';
import { calcularJogo, compararJogo, semanaDoJogo, foiCorrida, xpDoTreino, XP_TEMPO, XP_SEMANA } from './jogo.js';
import { festejar, placa, barra } from './festa.js';
import { convite } from './instalar.js';
import { abrirChat } from './chat.js';
import { lerPrint, lerPrintNoClaude, pedidoDoPrint, lerResposta } from './print.js';
import { levarAoClaude } from './claude.js';
import { NO_CLAUDE, recurso } from './casa.js';
import { aceitaImagem } from './ia.js';

const tela = document.querySelector('#tela');

/* ---------- peças comuns ---------- */

const botaoAjustes = () => h('a', { class: 'icone', href: '#ajustes', 'aria-label': 'Configurações' },
  svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    svg('path', { d: 'M4 7h9M19 7h1M4 17h1M11 17h9' }),
    svg('circle', { cx: 16, cy: 7, r: 2.6 }), svg('circle', { cx: 8, cy: 17, r: 2.6 })));

const topo = (titulo, subtitulo) => h('div', { class: 'topo' },
  h('div', {}, h('h1', {}, titulo), subtitulo && h('p', { class: 'suave' }, subtitulo)), botaoAjustes());

const SITUACOES = { feito: 'feito', perdido: 'perdido', pendente: 'pendente', descanso: 'descanso' };
const marca = (s) => h('span', { class: `marca ${s === 'feito' ? 'feito-m' : s}`, 'aria-hidden': 'true' },
  { feito: '✓', perdido: '✕' }[s] ?? '');

// Partes da tela que mudam quando um registro muda (nível, sequência, semana).
let vivos = [];
function vivo(criar) {
  let el = criar();
  vivos.push(() => { const novo = criar(); el.replaceWith(novo); el = novo; });
  return el;
}

function salvar(iso, mudancas) {
  try {
    gravar(iso, mudancas);
  } catch {
    avisar('Não consegui salvar. Veja se há espaço livre no celular.');
  }
  vivos.forEach((atualizar) => atualizar());
}

// Salva e, se o treino acabou de ser concluído, comemora.
function concluir(treino, mudancas) {
  const registros = lerRegistros();
  const antes = calcularJogo(registros);
  salvar(treino.iso, { ...mudancas, feito: true });
  if (registros[treino.iso]?.feito) return;
  const novos = lerRegistros();
  const depois = calcularJogo(novos);
  festejar(treino, novos[treino.iso] ?? {}, antes, depois, compararJogo(antes, depois));
}

/* ---------- peças do jogo ---------- */

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function placarDoJogador() {
  const { nivel, sequencia } = calcularJogo(lerRegistros());
  return h('a', { class: 'jogador', href: '#conquistas' },
    placa(String(nivel.numero)),
    h('div', {}, h('h2', {}, nivel.nome), barra(nivel.fracao),
      h('small', {}, nivel.proximo ? `Nível ${nivel.numero}. Faltam ${nivel.falta} XP` : `Nível ${nivel.numero}, o máximo`)),
    h('div', { class: `sequencia ${sequencia ? 'acesa' : ''}` },
      h('strong', {}, svg('svg', { viewBox: '0 0 22 24', 'aria-hidden': 'true' },
        svg('path', { d: 'M11.500 1c.8 4.200 7.500 7 7.500 13.500A8 8 0 0 1 3 14.500c0-3 1.500-5 3-6.500.3 1.600 1 2.700 2.200 3.200C7.700 7.500 8.800 3.500 11.500 1z' })), String(sequencia)),
      sequencia === 1 ? 'seguido' : 'seguidos'));
}

const NOMES_DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function missaoDaSemana(numero) {
  if (SEMANAS[numero - 1].livre) return comecoDoPlano();
  const registros = lerRegistros();
  const hoje = hojeISO();
  const { treinos, feitos, completa } = semanaDoJogo(numero, registros);
  return h('section', { class: 'cartao claro' },
    h('div', { class: 'linha-titulo' }, h('h2', {}, completa ? 'Semana completa' : 'Missão da semana'), h('span', { class: 'xp' }, `+${XP_SEMANA} XP`)),
    h('div', { class: 'pinos', 'aria-hidden': 'true' }, treinos.map((t) =>
      h('span', { class: t.iso === hoje ? 'hoje' : null }, marca(situacao(t, registros, hoje)), NOMES_DIAS[diasEntre(INICIO, t.iso) % 7]))),
    h('p', { class: 'suave' }, completa ? `Os ${treinos.length} treinos estão feitos. Bônus garantido.`
      : `${plural(feitos, 'treino feito', 'treinos feitos')} de ${treinos.length}. Complete todos para ganhar o bônus.`));
}

// Na semana livre não há missão: o cartão mostra quando o plano começa.
function comecoDoPlano() {
  const inicio = DIAS.find((d) => d.ehTreino).iso;
  return h('section', { class: 'cartao claro' },
    h('h2', {}, `O plano começa em ${dataCurta(inicio)}`),
    h('p', {}, 'Esta semana é livre: marque o que fizer. Nenhum dia dela conta como perdido.'),
    h('a', { class: 'botao leve', href: `#dia-${inicio}` }, 'Ver o primeiro treino'));
}

/* ---------- treino de um dia (usado em Hoje e no Calendário) ---------- */

function lerNumeroKm(texto) {
  const limpo = texto.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d+)?$/.test(limpo)) return null;
  const km = Math.round(Number(limpo) * 100) / 100;
  return km > 0 && km < 200 ? km : null;
}

function registroDaCorrida(treino, registro, aoLerPrint) {
  const { iso } = treino;
  const campoKm = h('input', { type: 'text', inputmode: 'decimal', id: 'km', autocomplete: 'off', maxlength: 6,
    'aria-describedby': 'km-ajuda km-erro', value: formatarKm(registro.km ?? treino.km ?? 0).replace(/^0$/, ''),
    placeholder: treino.km ? null : 'ex.: 3,5' });
  const erroKm = h('p', { class: 'erro', id: 'km-erro' });
  const pace = h('strong', { 'aria-live': 'polite' });
  const ajudaPace = h('p', { class: 'erro' });

  const partes = registro.seg ? formatarTempo(registro.seg).split(':') : ['', '', ''];
  const camposTempo = ['horas', 'min', 'seg'].map((nome, i) => h('input', { type: 'text', inputmode: 'numeric',
    autocomplete: 'off', maxlength: 2, placeholder: '00', value: partes[i], id: `tempo-${nome}`,
    'aria-label': { horas: 'Horas', min: 'Minutos', seg: 'Segundos' }[nome] }));

  const lerSeg = () => {
    const [hh, mm, ss] = camposTempo.map((c) => Number(c.value) || 0);
    return hh * 3600 + mm * 60 + ss || undefined;
  };
  const atualizar = () => {
    const valor = calcularPace(lerNumeroKm(campoKm.value), lerSeg());
    pace.textContent = valor ? `${formatarPace(valor)} min/km` : '–';
    ajudaPace.textContent = valor && (valor < 150 || valor > 1200) ? 'Esse pace parece estranho. Confira a distância e o tempo.' : '';
  };

  campoKm.addEventListener('input', () => {
    const km = lerNumeroKm(campoKm.value);
    const invalido = campoKm.value.trim() !== '' && km === null;
    campoKm.setAttribute('aria-invalid', invalido);
    erroKm.textContent = invalido ? 'Use só números, como 8 ou 8,5.' : '';
    salvar(iso, { km: km ?? undefined });
    atualizar();
  });
  campoKm.addEventListener('change', () => {
    // Campo vazio ou inválido volta para a distância planejada.
    if (lerNumeroKm(campoKm.value) !== null) return;
    campoKm.value = treino.km ? formatarKm(treino.km) : '';
    campoKm.dispatchEvent(new Event('input'));
  });
  camposTempo.forEach((campo, i) => {
    campo.addEventListener('input', () => {
      campo.value = campo.value.replace(/\D/g, '');
      salvar(iso, { seg: lerSeg() });
      atualizar();
      if (campo.value.length === 2) camposTempo[i + 1]?.focus();
    });
    campo.addEventListener('focus', () => campo.select());
    // Ao sair, arruma o que passou de 59 (75 min vira 01:15:00).
    campo.addEventListener('change', () => {
      const seg = lerSeg();
      if (seg && camposTempo.slice(1).some((c) => Number(c.value) > 59)) {
        formatarTempo(seg).split(':').forEach((v, j) => { camposTempo[j].value = v; });
      }
    });
  });
  atualizar();

  // Dados vindos do print: grava, marca como feito e mostra nos campos.
  const preencher = ({ km, seg }) => {
    aoLerPrint();
    campoKm.value = formatarKm(km);
    campoKm.removeAttribute('aria-invalid');
    erroKm.textContent = '';
    formatarTempo(seg).split(':').forEach((v, i) => { camposTempo[i].value = v; });
    atualizar();
    concluir(treino, { km, seg });
  };

  const cartao = h('section', { class: 'cartao' },
    h('h2', {}, 'Registro'),
    h('div', { class: 'campos' },
      envioDePrint(treino, preencher),
      h('div', {},
        h('label', { for: 'km' }, 'Distância'),
        h('div', { class: 'com-unidade' }, campoKm, h('span', { 'aria-hidden': 'true' }, 'km')),
        treino.ajuda && h('p', { class: 'ajuda', id: 'km-ajuda' }, treino.ajuda),
        erroKm),
      h('fieldset', {},
        h('legend', {}, 'Tempo'),
        h('div', { class: 'tempo' },
          h('div', {}, camposTempo[0], h('small', { 'aria-hidden': 'true' }, 'horas')), h('span', { 'aria-hidden': 'true' }, ':'),
          h('div', {}, camposTempo[1], h('small', { 'aria-hidden': 'true' }, 'min')), h('span', { 'aria-hidden': 'true' }, ':'),
          h('div', {}, camposTempo[2], h('small', { 'aria-hidden': 'true' }, 'seg')))),
      h('div', {}, h('div', { class: 'pace' }, h('span', {}, 'Pace'), pace), ajudaPace),
      h('div', {},
        h('label', { for: 'nota' }, 'Anotações'),
        h('textarea', { id: 'nota', rows: 3, maxlength: 1000, placeholder: 'Como me senti, se tive dor…',
          oninput: (e) => salvar(iso, { nota: e.target.value }) }, registro.nota ?? ''))));

  return { cartao, kmAtual: () => lerNumeroKm(campoKm.value) ?? undefined };
}

function envioDePrint(treino, preencher) {
  const recado = h('div', { class: 'recado', role: 'status' });
  const dizer = (...conteudo) => recado.replaceChildren(...conteudo);
  const resumo = ({ km, seg }) => `${formatarKm(km)} km em ${formatarTempo(seg)}`;

  const usar = (lido) => {
    preencher(lido);
    const origem = lido.voltas ? `Somei ${lido.voltas} ${lido.voltas === 1 ? 'volta' : 'voltas'} do print: ` : 'Li do print: ';
    dizer(h('p', {}, `${origem}${resumo(lido)}. Gravei e marquei como feito. Confira os números abaixo.`),
      ...(lido.confere ? [] : [h('p', { class: 'erro' }, 'O ritmo do print não bate com essa distância e esse tempo. Corrija o que estiver errado.')]));
    // Se eu já saí deste treino, o resultado aparece mesmo assim.
    if (!recado.isConnected) { avisar(`Print gravado: ${resumo(lido)}`); desenhar(); }
  };

  const receber = (lido) => {
    if (!lido.inteiro) { usar(lido); return; }
    dizer(
      h('p', {}, `O print mostra o treino inteiro, com os trotes: ${resumo(lido)}. Para gravar só a parte principal, envie um print da tela de voltas.`),
      h('button', { class: 'botao leve', type: 'button', onclick: () => usar(lido) }, 'Gravar o treino inteiro'));
    if (!recado.isConnected) avisar('O print ainda não foi gravado. Envie de novo na tela do treino.');
  };

  const ler = async (arquivo) => {
    botao.disabled = true;
    dizer(h('p', {}, NO_CLAUDE ? 'O Claude está lendo o print. Pode levar até um minuto.' : 'Lendo o print…'));
    try {
      receber(await (NO_CLAUDE ? lerPrintNoClaude : lerPrint)(arquivo, treino));
    } catch (erro) {
      dizer(h('p', { class: 'erro' }, erro.message));
      if (!recado.isConnected) avisar(erro.message);
    } finally {
      botao.disabled = false;
    }
  };

  // Sem chave: o pedido vai para o Claude pela área de cópia, e a resposta volta por ela.
  const mostrarPassos = () => {
    const erro = h('p', { class: 'erro', role: 'alert' });
    const tentar = (texto) => {
      try { receber(lerResposta(texto, treino)); } catch (e) { erro.textContent = e.message; }
    };
    const campo = h('textarea', { id: 'resposta', rows: 3, placeholder: 'Toque e segure para colar',
      oninput: () => { if (campo.value.trim()) tentar(campo.value); } });
    const campoManual = h('div', { hidden: true }, h('label', { for: 'resposta' }, 'Resposta do Claude'), campo);

    dizer(
      h('ol', {}, ['Copie o pedido. O site do Claude abre em seguida. Se preferir, use o app dele.', 'Lá, cole o pedido, anexe o print e envie.', 'Copie a resposta, volte aqui e toque em Colar resposta. Se aparecer um balão Colar, toque nele.']
        .map((p) => h('li', {}, p))),
      h('button', { class: 'botao', type: 'button', onclick: async () => {
        erro.textContent = '';
        try { await levarAoClaude(pedidoDoPrint(treino)); avisar('Pedido copiado. Cole no Claude.'); } catch (e) { erro.textContent = e.message; }
      } }, 'Copiar pedido'),
      h('button', { class: 'botao leve', type: 'button', onclick: async () => {
        erro.textContent = '';
        let texto;
        try {
          texto = await navigator.clipboard.readText();
        } catch {
          // O celular não liberou a leitura: dá para colar à mão.
          campoManual.hidden = false;
          campo.focus();
          return;
        }
        tentar(texto);
      } }, 'Colar resposta'),
      erro, campoManual);
  };

  const escolher = h('input', { type: 'file', accept: 'image/*', hidden: true, id: 'arquivo-print',
    onchange: () => {
      const arquivo = escolher.files[0];
      escolher.value = '';
      if (arquivo) ler(arquivo);
    } });
  const botao = h('button', { class: 'botao leve', type: 'button', onclick: () => {
    if (NO_CLAUDE || lerChave()) escolher.click();
    else mostrarPassos();
  } }, 'Enviar print do Strava');

  // Dentro do Claude, há contas ou aparelhos em que ele não recebe imagens.
  if (NO_CLAUDE) aceitaImagem().then((aceita) => {
    if (aceita) return;
    botao.hidden = true;
    dizer(h('p', {}, 'Aqui o Claude não recebe imagens. Digite a distância e o tempo abaixo.'));
  });

  return h('div', { class: 'print' }, botao, escolher, recado);
}

function blocoDoDia(treino) {
  const registro = lerRegistros()[treino.iso] ?? {};
  const corrida = treino.corrida && registroDaCorrida(treino, registro, () => { feito.checked = true; });
  const passos = treino.passos.map((p) => h('li', {}, p));

  const feito = h('input', { type: 'checkbox', id: 'feito', checked: registro.feito,
    onchange: (e) => {
      const ok = e.target.checked;
      // Ao marcar, a distância que está na tela (a planejada, se não foi mudada) fica registrada.
      if (ok) concluir(treino, corrida ? { km: corrida.kmAtual() } : {});
      else salvar(treino.iso, { feito: undefined });
    } });

  return [
    h('section', { class: 'cartao amarelo treino' },
      h('div', { class: 'linha-titulo' }, h('p', { class: 'nome' }, treino.titulo), h('span', { class: 'xp' }, `+${xpDoTreino(treino)} XP`)),
      h('p', { class: `numero ${treino.destaque.length > 8 ? 'longo' : ''}` }, treino.destaque),
      treino.tipo === 'descanso' && h('p', {}, 'Dia de recuperar. Nada para correr.'),
      treino.tipo === 'livre' && h('p', {}, 'Se correu, anote abaixo. Se fez outro treino, é só marcar como feito.'),
      passos.length > 0 && h('ol', {}, passos)),
    corrida && corrida.cartao,
    h('label', { class: 'feito', for: 'feito' }, feito, 'Feito'),
    h('button', { class: 'botao leve', type: 'button', onclick: () => abrirChat(treino.iso) }, 'Tirar dúvida'),
  ];
}

/* ---------- telas ---------- */

function telaHoje() {
  const hoje = hojeISO();
  const treino = treinoDoDia(hoje);
  if (treino) {
    return [topo(dataLonga(hoje), `Semana ${treino.semana} de ${TOTAL_SEMANAS}`), avisoSemConta(), trilha(treino.semana), vivo(placarDoJogador),
      !NO_CLAUDE && convite({ dispensavel: true }), ...blocoDoDia(treino), vivo(() => missaoDaSemana(treino.semana))];
  }
  const antes = hoje < INICIO;
  const faltam = diasEntre(hoje, INICIO);
  return [
    topo(dataLonga(hoje), antes ? 'O plano ainda não começou' : 'As 40 semanas terminaram'),
    avisoSemConta(),
    trilha(antes ? 1 : TOTAL_SEMANAS),
    placarDoJogador(),
    !NO_CLAUDE && convite({ dispensavel: true }),
    h('section', { class: 'cartao' },
      h('h2', {}, antes ? `O treino começa em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}, em ${dataCompleta(INICIO)}` : 'Plano concluído'),
      h('p', {}, antes ? 'Você já pode ver todas as semanas no Calendário.' : 'Seus registros continuam guardados em Progresso.')),
    h('a', { class: 'botao', href: antes ? `#dia-${INICIO}` : '#progresso' }, antes ? 'Ver o primeiro treino' : 'Ver meu progresso'),
  ];
}

let semanaVisitada = null; // para o Calendário reabrir onde eu estava

function telaDia(iso) {
  const treino = treinoDoDia(iso);
  if (!treino) return telaCalendario();
  semanaVisitada = treino.semana;
  return [h('a', { class: 'voltar', href: '#calendario' }, '‹ Calendário'),
    topo(dataLonga(iso), `Semana ${treino.semana} de ${TOTAL_SEMANAS}`), ...blocoDoDia(treino)];
}

const INICIAIS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function telaCalendario() {
  const registros = lerRegistros();
  const hoje = hojeISO();
  const semanaAtual = treinoDoDia(hoje)?.semana;

  return [
    topo('Calendário', 'Força na segunda e na quarta, qualidade na terça, longão na sexta. Toque em um dia para abrir e marcar.'),
    h('p', { class: 'legenda' }, ['feito', 'perdido', 'pendente', 'descanso'].map((s) => h('span', {}, marca(s), s[0].toUpperCase() + s.slice(1)))),
    SEMANAS.map((semana) => {
      const dias = DIAS.slice((semana.numero - 1) * 7, semana.numero * 7);
      const { treinos, feitos, completa } = semanaDoJogo(semana.numero, registros);
      const cor = completa ? 'amarelo' : semana.numero === semanaAtual ? 'claro' : '';
      return h('section', { class: `semana ${cor}`, id: `semana-${semana.numero}` },
        h('header', {}, h('h2', {}, `Semana ${semana.numero}`),
          h('p', {}, semana.livre ? 'Livre' : completa ? 'Completa' : `${feitos} de ${treinos.length}`)),
        h('p', { class: 'resumo' }, `${dataCurta(dias[0].iso)} a ${dataCurta(dias[6].iso)}`, h('br'), semana.livre ? 'Sem treino marcado: anote o que fizer' : `Ter ${semana.terca.resumo}, ${semana.sexta ? `sex ${semana.sexta} km` : 'dom maratona'}`),
        h('div', { class: 'dias' }, dias.map((dia, i) => {
          const s = situacao(dia, registros, hoje);
          return h('a', { href: `#dia-${dia.iso}`, class: dia.iso === hoje ? 'hoje' : null,
            'aria-label': `${dataLonga(dia.iso)}: ${dia.titulo}${dia.ehTreino ? `, ${dia.destaque}` : ''}${s === 'descanso' ? '' : `, ${SITUACOES[s]}`}` },
            h('span', {}, INICIAIS[i]), h('b', {}, String(Number(dia.iso.slice(8)))), marca(s));
        })));
    }),
  ];
}

const FILTROS = { leve: 'Leve', longao: 'Longão', tiros: 'Tiros', forte: 'Forte', rm: 'Ritmo de maratona', livre: 'Semana livre', maratona: 'Maratona' };
const LINHAS_HISTORICO = 10;
let tipoEscolhido = null;

function telaProgresso() {
  const registros = lerRegistros();
  const hoje = hojeISO();
  const largura = Math.min(tela.clientWidth, 560) - 64; // margens da tela e do cartão
  const feitos = DIAS.filter((d) => registros[d.iso]?.feito);
  const corridas = feitos.filter((d) => foiCorrida(d, registros[d.iso])).map((d) => {
    const { km, seg } = registros[d.iso];
    return { ...d, km, seg, pace: calcularPace(km, seg) };
  });

  // Os dias livres que eu marcar entram na conta, e no total também.
  const concluidos = feitos.filter((d) => d.tipo !== 'descanso');
  const total = DIAS.filter((d) => d.ehTreino).length + concluidos.filter((d) => d.tipo === 'livre').length;
  const longoes = SEMANAS.map((s) => corridas.find((c) => c.semana === s.numero && c.tipo === 'longao')?.km ?? 0);
  const semanaAtual = treinoDoDia(hoje)?.semana ?? (hoje < INICIO ? 1 : TOTAL_SEMANAS);

  return [
    topo('Progresso'),
    h('div', { class: 'placar' },
      h('section', { class: 'cartao claro' }, h('strong', { class: 'grande' }, String(concluidos.length)),
        h('p', { class: 'suave' }, `de ${total} treinos concluídos`)),
      h('section', { class: 'cartao claro' }, h('strong', { class: 'grande' }, String(diasAteProva(hoje))),
        h('p', { class: 'suave' }, `${diasAteProva(hoje) === 1 ? 'dia' : 'dias'} até a prova, em ${dataCompleta(PROVA)}`))),
    h('section', { class: 'cartao' }, h('h2', {}, 'Longão por semana (km)'), graficoLongao(largura, longoes, semanaAtual)),
    cartaoPace(corridas.filter((c) => c.pace), largura),
    cartaoHistorico(corridas.reverse()),
  ];
}

function cartaoPace(comPace, largura) {
  const cartao = h('section', { class: 'cartao' });
  const desenhar = () => {
    const tipos = Object.keys(FILTROS).filter((t) => comPace.some((c) => c.tipo === t));
    if (!tipos.includes(tipoEscolhido)) tipoEscolhido = comPace.at(-1)?.tipo;
    cartao.replaceChildren(h('h2', {}, 'Evolução do pace (min/km)'), ...(tipos.length
      ? [h('div', { class: 'filtros', role: 'group', 'aria-label': 'Tipo de treino' }, tipos.map((t) =>
          h('button', { type: 'button', 'aria-pressed': String(t === tipoEscolhido), onclick: () => { tipoEscolhido = t; desenhar(); } }, FILTROS[t]))),
        ...graficoPace(largura, comPace.filter((c) => c.tipo === tipoEscolhido))]
      : [h('p', { class: 'suave' }, 'Marque uma corrida como feita, com distância e tempo, para ver o gráfico.')]));
  };
  desenhar();
  return cartao;
}

function cartaoHistorico(corridas) {
  const cartao = h('section', { class: 'cartao' });
  const desenhar = (todas) => cartao.replaceChildren(h('h2', {}, 'Histórico de corridas'), ...(corridas.length
    ? [h('table', {},
        h('thead', {}, h('tr', {}, ['Data', 'km', 'Tempo', 'Pace'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, corridas.slice(0, todas ? undefined : LINHAS_HISTORICO).map((c) => h('tr', {},
          h('td', {}, h('a', { href: `#dia-${c.iso}` }, dataCompleta(c.iso), h('small', {}, TIPOS[c.tipo]))),
          h('td', {}, c.km ? formatarKm(c.km) : '–'),
          h('td', {}, c.seg ? formatarTempo(c.seg) : '–'),
          h('td', {}, c.pace ? formatarPace(c.pace) : '–'))))),
      !todas && corridas.length > LINHAS_HISTORICO && h('button', { class: 'botao leve', type: 'button', onclick: () => desenhar(true) },
        `Ver todas as ${corridas.length}`)].filter(Boolean)
    : [h('p', { class: 'suave' }, 'As corridas marcadas como feitas aparecem aqui.')]));
  desenhar(false);
  return cartao;
}

function telaConquistas() {
  const jogo = calcularJogo(lerRegistros());
  const { nivel } = jogo;
  const numero = (valor, texto) => h('section', { class: 'cartao claro' }, h('strong', { class: 'grande' }, String(valor)), h('p', { class: 'suave' }, texto));
  return [
    topo('Conquistas'),
    h('section', { class: 'cartao amarelo' },
      h('p', { class: 'nome' }, `Nível ${nivel.numero}`), h('h1', {}, nivel.nome), barra(nivel.fracao),
      h('p', {}, nivel.proximo ? `${jogo.xp} XP. Faltam ${nivel.falta} para ${nivel.proximo}.` : `${jogo.xp} XP. Você chegou ao nível máximo.`)),
    h('div', { class: 'placar' }, numero(jogo.sequencia, jogo.sequencia === 1 ? 'treino seguido' : 'treinos seguidos'),
      numero(jogo.recorde, 'melhor sequência'), numero(jogo.semanasCompletas, jogo.semanasCompletas === 1 ? 'semana completa' : 'semanas completas')),
    h('section', { class: 'cartao' },
      h('div', { class: 'linha-titulo' }, h('h2', {}, 'Números de peito'), h('p', { class: 'suave' }, `${jogo.conquistas.filter((q) => q.ganha).length} de ${jogo.conquistas.length}`)),
      h('ul', { class: 'conquistas' }, jogo.conquistas.map((q) => h('li', {}, placa(q.placa, !q.ganha), q.nome,
        h('small', {}, q.ganha ? 'Conquistado' : `${q.atual} de ${q.meta}`))))),
    h('section', { class: 'cartao' },
      h('h2', {}, 'Como ganhar XP'),
      h('ul', { class: 'regras' }, [
        ['Corrida leve, longão e ritmo de maratona', '10 por km do plano'], ['Tiros e ritmo forte', '80'], ['Força', '30'], ['Dia livre da semana 1', '50'], ['Descanso marcado', '10'],
        ['Anotar o tempo da corrida', `${XP_TEMPO}`], ['Completar a semana', `${XP_SEMANA}`], ['Maratona', '1000'],
      ].map(([o, quanto]) => h('li', {}, h('span', {}, o), h('b', {}, quanto)))),
      h('p', { class: 'ajuda' }, 'Correr além do plano não rende mais XP, e faltar não tira o que você já ganhou. Com dor, descanse.')),
  ];
}

function telaAjustes() {
  return [h('a', { class: 'voltar', href: '#hoje' }, '‹ Hoje'), h('div', { class: 'topo' }, h('h1', {}, 'Configurações')),
    ...(NO_CLAUDE ? [avisoSemConta(), cartaoClaude()] : [convite({ dispensavel: false }), cartaoChave()]), cartaoBackup()];
}

// Dentro do Claude sem acesso aos registros (sem login, por exemplo): nada do que for marcado fica guardado.
let semConta = false;
const avisoSemConta = () => semConta && h('section', { class: 'cartao claro', role: 'alert' },
  h('h2', {}, 'Seus treinos não estão sendo salvos'),
  h('p', {}, 'Não consegui abrir seus registros na conta do Claude. Entre na sua conta e abra o app de novo.'));

function cartaoClaude() {
  return h('section', { class: 'cartao' }, h('h2', {}, 'Claude'),
    h('p', {}, 'O app usa a sua conta do Claude para ler os prints do Strava e responder às dúvidas, sem chave da API. Cada uso conta no limite do seu plano, como uma mensagem no chat.'),
    h('p', { class: 'ajuda' }, 'Na primeira vez em cada abertura, o Claude pede sua permissão. Cada pergunta envia a ele o treino do dia e suas últimas anotações. O print também vai para ele ser lido, e o app não guarda a imagem.'));
}

function cartaoChave() {
  const cartao = h('section', { class: 'cartao' });
  const desenhar = () => {
    const chave = lerChave();
    const campo = h('input', { type: 'password', id: 'chave', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'sk-ant-…' });
    const erro = h('p', { class: 'erro', role: 'alert' });
    const guardar = () => {
      const nova = campo.value.trim();
      if (!/^sk-ant-[\x21-\x7e]+$/.test(nova)) {
        erro.textContent = 'A chave precisa começar com sk-ant- e não ter espaços. Copie de novo do site.';
        return;
      }
      try { salvarChave(nova); } catch { avisar('Não consegui salvar a chave neste celular.'); return; }
      avisar('Chave salva neste celular');
      desenhar();
    };
    cartao.replaceChildren(h('h2', {}, 'Chave da API para o chat e os prints'), ...(chave
      ? [h('p', {}, `Chave salva, terminada em ${chave.slice(-4)}.`),
        h('button', { class: 'botao leve', type: 'button', onclick: () => { apagarChave(); avisar('Chave removida'); desenhar(); } }, 'Remover chave')]
      : [h('p', {}, 'Opcional. Sem chave, o app prepara o pedido e você cola no Claude, com a conta que já tem. Com chave, tudo acontece aqui dentro, mas a API é cobrada à parte.'),
        h('div', { class: 'campo' }, h('label', { for: 'chave' }, 'Chave da Anthropic'), campo, erro),
        h('button', { class: 'botao', type: 'button', onclick: guardar }, 'Salvar chave')]),
      h('p', { class: 'ajuda' }, 'A chave fica só neste celular e não entra no backup. Cada pergunta do chat envia à Anthropic o treino do dia e suas últimas anotações. O print do Strava também vai para lá ser lido, e o app não guarda a imagem.'));
  };
  desenhar();
  return cartao;
}

const ONDE = NO_CLAUDE ? 'na sua conta do Claude' : 'neste celular';

function cartaoBackup() {
  const area = h('div');
  const contar = (registros) => {
    const n = Object.keys(registros).length;
    return `${n} ${n === 1 ? 'dia registrado' : 'dias registrados'}`;
  };

  const exportar = async () => {
    const arquivo = criarBackup();
    if (NO_CLAUDE) {
      const downloads = await recurso('downloads');
      if (!downloads) { avisar('Aqui não dá para salvar arquivos. Abra o app pelo Claude no navegador do computador.'); return; }
      try {
        await downloads.save({ filename: arquivo.name, data: arquivo });
        avisar('Backup exportado');
      } catch (erro) {
        if (erro?.code !== 'declined') avisar(erro?.code === 'host_unavailable'
          ? 'Este app do Claude não salva arquivos. Abra pelo navegador para exportar.' : 'Não consegui exportar o backup.');
      }
      return;
    }
    // No celular, abre o menu de compartilhar (salvar em Arquivos, enviar por e-mail). Senão, baixa o arquivo.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] })) {
      try {
        await navigator.share({ files: [arquivo] });
        return;
      } catch (erro) {
        if (erro.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(arquivo);
    const link = h('a', { href: url, download: arquivo.name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    avisar('Backup exportado');
  };

  const escolher = h('input', { type: 'file', accept: '.json,application/json', hidden: true, id: 'arquivo-backup',
    onchange: async () => {
      const arquivo = escolher.files[0];
      escolher.value = '';
      if (!arquivo) return;
      try {
        const backup = await lerBackup(arquivo);
        area.replaceChildren(h('div', { class: 'confirma', role: 'alert' },
          h('p', {}, `O backup tem ${contar(backup.registros)}. Importar apaga o que está ${ONDE} agora (${contar(lerRegistros())}).`),
          h('button', { class: 'botao', type: 'button', onclick: async (e) => {
            e.target.disabled = true;
            try {
              await restaurarBackup(backup);
            } catch (erro) {
              avisar(NO_CLAUDE ? erro.message : 'Não consegui salvar o backup neste celular.');
              return;
            } finally {
              e.target.disabled = false;
            }
            area.replaceChildren();
            avisar('Backup importado');
          } }, 'Substituir pelos do backup'),
          h('button', { class: 'botao leve', type: 'button', onclick: () => area.replaceChildren() }, 'Cancelar')));
      } catch (erro) {
        area.replaceChildren(h('p', { class: 'erro', role: 'alert' }, erro.message));
      }
    } });

  return h('section', { class: 'cartao' }, h('h2', {}, 'Backup'),
    h('p', {}, NO_CLAUDE
      ? 'Seus registros ficam na sua conta do Claude e aparecem onde você abrir o app com ela. Para trazer o que anotou no app do site, exporte o backup lá e importe aqui.'
      : 'Seus registros ficam só neste celular, e apagar o ícone do app apaga tudo. Exporte de vez em quando para não perder nada.'),
    h('button', { class: 'botao', type: 'button', onclick: exportar }, 'Exportar backup'),
    h('button', { class: 'botao leve', type: 'button', onclick: () => escolher.click() }, 'Importar backup'),
    escolher, area);
}

/* ---------- navegação ---------- */

const TELAS = { hoje: telaHoje, calendario: telaCalendario, progresso: telaProgresso, conquistas: telaConquistas, ajustes: telaAjustes, dia: telaDia };
let diaDesenhado = null;

function desenhar() {
  const rota = location.hash.slice(1);
  const dia = rota.match(/^dia[-/](\d{4}-\d\d-\d\d)$/);
  const [nome, parametro] = dia ? ['dia', dia[1]] : [rota];
  const atual = TELAS[nome] ? nome : 'hoje';
  diaDesenhado = hojeISO();
  vivos = [];
  tela.replaceChildren(...TELAS[atual](parametro).flat().filter(Boolean));

  const aba = atual === 'dia' ? 'calendario' : atual;
  for (const link of document.querySelectorAll('.abas a')) {
    if (link.hash === `#${aba}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (atual === 'calendario') {
    const semana = semanaVisitada ?? treinoDoDia(diaDesenhado)?.semana ?? 1;
    semanaVisitada = null;
    if (semana > 1) { document.querySelector(`#semana-${semana}`).scrollIntoView(); return; }
  }
  scrollTo(0, 0);
}

let pronto = false; // dentro do Claude, só desenha depois de trazer os registros
addEventListener('hashchange', () => { if (pronto) { desenhar(); tela.focus({ preventScroll: true }); } });

// O app pode ficar aberto de um dia para o outro: ao voltar para ele, mostra o dia certo.
// Dentro do Claude, também traz o que foi marcado em outro aparelho, se nenhum campo estiver em uso.
document.addEventListener('visibilitychange', async () => {
  if (NO_CLAUDE && document.hidden) gravarPendentes();
  if (document.hidden || !pronto) return;
  const mudou = NO_CLAUDE && !tela.contains(document.activeElement?.closest('input, textarea')) && await recarregar();
  if (mudou || diaDesenhado !== hojeISO()) desenhar();
});
addEventListener('pagehide', () => { if (NO_CLAUDE) gravarPendentes(); });

let larguraAnterior = innerWidth;
addEventListener('resize', () => {
  if (innerWidth !== larguraAnterior && location.hash === '#progresso') desenhar();
  larguraAnterior = innerWidth;
});

async function abrirNoClaude() {
  tela.replaceChildren(h('div', { class: 'sem-carregar carregando', role: 'status' }, h('h1', {}, 'Carregando seus treinos…')));
  quandoFalhar(avisar);
  try {
    semConta = !(await conectar((temCopia) => avisar(temCopia
      ? 'O Claude está demorando. Mostro a última cópia: confira se está tudo certo.'
      : 'Ainda buscando seus treinos. Confira a internet.')));
  } catch {
    semConta = true;
  }
  pronto = true;
  desenhar();
}

if (NO_CLAUDE) {
  abrirNoClaude();
} else {
  pronto = true;
  desenhar();
  navigator.storage?.persist?.(); // pede ao navegador para não apagar os registros
  navigator.serviceWorker?.register('sw.js');
}
