import { SEMANAS, PROVA, diasEntre, dataCurta, formatarKm, formatarPace } from './plano.js';
import { h, svg } from './tela.js';

// Trilha das 40 semanas: o relevo é a distância de cada longão, e o corredor está na semana atual.
export function trilha(semanaAtual) {
  const L = 343, A = 92, CHAO = A, ESQ = 14, DIR = 14;
  const pontos = SEMANAS.map((s, i) => [ESQ + (i / (SEMANAS.length - 1)) * (L - ESQ - DIR), CHAO - 6 - (s.livre ? 5 : s.sexta ?? 42.2) * 1.15]);
  // Curva que passa por todos os pontos (Catmull-Rom).
  const curva = (pts) => pts.slice(1).map(([x, y], i) => {
    const [a, b, c, d] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]];
    return `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (d[0] - b[0]) / 6} ${c[1] - (d[1] - b[1]) / 6} ${x} ${y}`;
  }).join('');
  const area = (pts, x0, x1) => `M${x0} ${CHAO}V${pts[0][1]}L${pts[0][0]} ${pts[0][1]}${curva(pts)}H${x1}V${CHAO}z`;

  const n = Math.max(1, Math.min(SEMANAS.length, semanaAtual));
  const [x, y] = pontos[n - 1];
  const [fx, fy] = pontos.at(-1);
  return svg('svg', { class: 'trilha', viewBox: `0 0 ${L} ${A}`, 'aria-hidden': 'true' },
    svg('path', { class: 'chao', d: area(pontos, 0, L) }),
    svg('path', { class: 'andado', d: area(pontos.slice(0, n), 0, x) }),
    n < 38 && [
      svg('path', { class: 'mastro', d: `M${fx} ${fy}V${fy - 30}` }),
      svg('path', { class: 'bandeira', d: `M${fx} ${fy - 31}l-19 7 19 7z` }),
    ],
    svg('g', { transform: `translate(${Math.min(x, L - 16)} ${Math.max(16, y - 15)})` },
      svg('circle', { class: 'pino', r: 14 }),
      svg('path', { class: 'corredor', transform: 'scale(.72) translate(-12.5 -12.5)',
        d: 'M13 4.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M7 21l3-5 1-3M9 9l4-2 3 4h3M13 7l-2 6 4 3v5' })));
}

// Toque, arraste ou setas do teclado escolhem um item; a leitura dele aparece acima do gráfico.
function interagir(grafico, total, inicial, xDoItem, aoEscolher) {
  let atual = inicial;
  const escolher = (i) => { atual = Math.max(0, Math.min(total - 1, i)); aoEscolher(atual); };
  const pelaPosicao = (e) => {
    const x = e.clientX - grafico.getBoundingClientRect().left;
    let melhor = 0;
    for (let i = 1; i < total; i++) if (Math.abs(xDoItem(i) - x) < Math.abs(xDoItem(melhor) - x)) melhor = i;
    escolher(melhor);
  };
  grafico.addEventListener('pointerdown', pelaPosicao);
  grafico.addEventListener('pointermove', pelaPosicao);
  grafico.addEventListener('keydown', (e) => {
    const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (passo) { e.preventDefault(); escolher(atual + passo); }
  });
  escolher(inicial);
}

/* km de longão por semana: feito sobre planejado */
export function graficoLongao(largura, feitos, semanaInicial) {
  const ALT = 170, ESQ = 26, BASE = ALT - 22, TOPO = 10;
  const maximo = Math.max(35, ...feitos);
  const faixa = (largura - ESQ) / SEMANAS.length;
  const y = (km) => BASE - (km / maximo) * (BASE - TOPO);
  const x = (i) => ESQ + i * faixa;
  const barra = (km, i, classe) => {
    if (!km) return null;
    const l = faixa - 2, r = Math.min(3, l / 2), x0 = x(i) + 1, y0 = y(km);
    return svg('path', { class: classe, d: `M${x0} ${BASE}V${y0 + r}q0 ${-r} ${r} ${-r}h${l - 2 * r}q${r} 0 ${r} ${r}V${BASE}z` });
  };

  const coluna = svg('rect', { class: 'coluna', y: TOPO, width: faixa, height: BASE - TOPO });
  const leitura = h('p', { class: 'leitura', 'aria-live': 'polite' });
  const grafico = svg('svg', { class: 'grafico', viewBox: `0 0 ${largura} ${ALT}`, height: ALT, tabindex: 0, role: 'img',
    'aria-label': 'Quilômetros de longão por semana. Use as setas para ler cada semana.' },
    [0, 10, 20, 30].map((km) => [
      svg('line', { class: 'grade', x1: ESQ, x2: largura, y1: y(km), y2: y(km) }),
      svg('text', { x: ESQ - 6, y: y(km) + 4, 'text-anchor': 'end' }, String(km)),
    ]),
    SEMANAS.map((s, i) => barra(s.sexta, i, 'plano')),
    feitos.map((km, i) => barra(km, i, 'dado')),
    coluna,
    [1, 10, 20, 30, 40].map((n) => svg('text', { x: x(n - 1) + faixa / 2, y: ALT - 4, 'text-anchor': n === 40 ? 'end' : 'middle' }, String(n))));

  interagir(grafico, SEMANAS.length, semanaInicial - 1, (i) => x(i) + faixa / 2, (i) => {
    coluna.setAttribute('x', x(i));
    const plano = SEMANAS[i].sexta;
    leitura.replaceChildren(`Semana ${i + 1}: `,
      ...(plano ? [h('b', {}, `${formatarKm(feitos[i])} km`), ` de ${plano} km`] : [SEMANAS[i].livre ? 'semana livre, sem longão no plano' : 'sem longão, é a semana da prova']));
  });

  return [leitura, grafico, h('p', { class: 'chave' },
    h('span', {}, h('i', { class: 'dado' }), 'Feito'), h('span', {}, h('i'), 'Planejado'))];
}

/* evolução do pace: um ponto por corrida; mais rápido fica mais alto */
export function graficoPace(largura, pontos) {
  const ALT = 190, ESQ = 40, DIR = 10, BASE = ALT - 24, TOPO = 14;
  const paces = pontos.map((p) => p.pace);
  const passo = [5, 10, 15, 30, 60, 120, 300, 600].find((s) => (Math.max(...paces) - Math.min(...paces)) / s <= 3) ?? 1200;
  let rapido = Math.floor(Math.min(...paces) / passo) * passo;
  let lento = Math.ceil(Math.max(...paces) / passo) * passo;
  if (rapido === lento) { rapido -= passo; lento += passo; }
  const marcas = [];
  for (let s = rapido; s <= lento; s += passo) marcas.push(s);

  const primeiro = pontos[0].iso;
  const duracao = diasEntre(primeiro, pontos.at(-1).iso);
  const x = (p) => duracao
    ? ESQ + 8 + (diasEntre(primeiro, p.iso) / duracao) * (largura - ESQ - DIR - 8)
    : (ESQ + largura - DIR) / 2;
  const y = (pace) => TOPO + ((pace - rapido) / (lento - rapido)) * (BASE - TOPO);

  const mira = svg('line', { class: 'mira', y1: TOPO, y2: BASE });
  const alvo = svg('circle', { class: 'ponto', r: 7 });
  const leitura = h('p', { class: 'leitura', 'aria-live': 'polite' });
  const grafico = svg('svg', { class: 'grafico', viewBox: `0 0 ${largura} ${ALT}`, height: ALT, tabindex: 0, role: 'img',
    'aria-label': 'Evolução do pace. Use as setas para ler cada corrida.' },
    marcas.map((s) => [
      svg('line', { class: 'grade', x1: ESQ, x2: largura, y1: y(s), y2: y(s) }),
      svg('text', { x: ESQ - 8, y: y(s) + 4, 'text-anchor': 'end' }, formatarPace(s)),
    ]),
    mira,
    svg('path', { class: 'linha', d: pontos.map((p, i) => `${i ? 'L' : 'M'}${x(p)} ${y(p.pace)}`).join('') }),
    pontos.length <= 20 && pontos.map((p) => svg('circle', { class: 'ponto', cx: x(p), cy: y(p.pace), r: 5 })),
    alvo,
    duracao > 0 && [
      svg('text', { x: ESQ, y: ALT - 4 }, dataCurta(primeiro)),
      svg('text', { x: largura, y: ALT - 4, 'text-anchor': 'end' }, dataCurta(pontos.at(-1).iso)),
    ]);

  interagir(grafico, pontos.length, pontos.length - 1, (i) => x(pontos[i]), (i) => {
    const p = pontos[i];
    for (const a of ['x1', 'x2']) mira.setAttribute(a, x(p));
    alvo.setAttribute('cx', x(p));
    alvo.setAttribute('cy', y(p.pace));
    leitura.replaceChildren(`${dataCurta(p.iso)}: `, h('b', {}, `${formatarPace(p.pace)} min/km`), ` em ${formatarKm(p.km)} km`);
  });

  return [leitura, grafico, h('p', { class: 'ajuda' }, 'Quanto mais alto o ponto, mais rápido.')];
}

export const diasAteProva = (hoje) => Math.max(0, diasEntre(hoje, PROVA));
