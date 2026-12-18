// Plano de treino: dados e regras, sem nada de tela.
// Rotina: força leve na segunda e na quarta, corrida com qualidade na terça, longão na sexta.
// Para mudar o plano, edite a tabela abaixo (semana: terça | sexta em km).

export const INICIO = '2026-12-14'; // segunda-feira da semana 1; todos os dias são contados a partir dela
export const PROVA = '2027-09-19';
export const TOTAL_SEMANAS = 40;

const TABELA = `
1: livre
2: 5 leve | 8
3: 6 leve | 9
4: 5 leve | 8
5: 6 c/ 6x1min | 10
6: 7 c/ 8x1min | 11
7: 7 c/ 6x2min | 12
8: 6 leve | 9
9: 8 c/ forte 15min | 12
10: 8 c/ 6x3min | 13
11: 8 c/ forte 20min | 15
12: 6 leve | 10
13: 8 c/ 5x800m | 14
14: 8 c/ forte 20min | 16
15: 9 c/ 6x800m | 17
16: 6 leve | 12
17: 9 c/ forte 25min | 18
18: 9 c/ 4x1,6km | 19
19: 10 c/ forte 30min | 21
20: 7 leve | 14
21: 10 c/ forte 30min | 22
22: 10 c/ 5x1km | 24
23: 10 c/ RM 8 | 26
24: 7 leve | 16
25: 10 c/ RM 6 | 24
26: 10 c/ 5x1km | 26
27: 11 c/ RM 8 | 28
28: 8 leve | 18
29: 11 c/ 6x1km | 27
30: 12 c/ RM 10 | 29
31: 12 c/ forte 40min | 30
32: 8 leve | 20
33: 12 c/ RM 10 | 28
34: 12 c/ 5x1,6km | 30
35: 8 leve | 22
36: 12 todo em RM | 30
37: 10 c/ RM 8 | 32
38: 8 c/ RM 6 | 22
39: 6 c/ RM 4 | 14
40: 4 leve | descanso
`;

export const TIPOS = {
  leve: 'Corrida leve',
  longao: 'Longão',
  tiros: 'Tiros',
  forte: 'Ritmo forte',
  rm: 'Ritmo de maratona',
  forca: 'Força leve',
  livre: 'Dia livre',
  maratona: 'Maratona',
  descanso: 'Descanso',
};

/* ---------- treino de terça ----------
   "5 leve" e "12 todo em RM": os km são a parte principal, e os trotes ficam à parte.
   "6 c/ 6x1min": os km são o treino total, já com os trotes. */

const TROTE = '10 min de trote leve';

// detalhe: vai no título, depois do tipo. resumo: a linha do Calendário.
function lerTerca(texto) {
  let m;
  if ((m = texto.match(/^(\d+) leve$/))) {
    return { tipo: 'leve', km: Number(m[1]), resumo: `${m[1]} km leves`,
      ajuda: 'O plano conta só a parte principal. Se gravou os trotes junto, pode anotar o total.',
      passos: [TROTE, `${m[1]} km leves, em ritmo de conversa: dá para falar frases inteiras`, TROTE] };
  }
  if ((m = texto.match(/^(\d+) todo em RM$/))) {
    return { tipo: 'rm', km: Number(m[1]), resumo: `${m[1]} km em ritmo de maratona`, trotesAParte: true,
      ajuda: 'Anote só a parte principal, sem os 10 min de trote antes e depois.',
      passos: [TROTE, `${m[1]} km em ritmo de maratona`, TROTE] };
  }

  const [, total, principal] = texto.match(/^(\d+) c\/ (.+)$/) ?? [];
  const inteiro = (tipo, detalhe, parte, passo) => ({ tipo, detalhe, km: Number(total), resumo: `${total} km com ${parte}`,
    ajuda: 'Anote o treino inteiro, com os trotes.',
    passos: [TROTE, passo, `${TROTE}. Se ainda não deu ${total} km, siga no trote até completar`] });

  if ((m = principal?.match(/^forte (\d+)min$/))) {
    return inteiro('forte', `${m[1]} min`, `${m[1]} min fortes`, `${m[1]} min contínuos em ritmo forte: só saem frases curtas`);
  }
  if ((m = principal?.match(/^RM (\d+)$/))) {
    return inteiro('rm', `${m[1]} km`, `${m[1]} km em ritmo de maratona`, `${m[1]} km em ritmo de maratona`);
  }
  if ((m = principal?.match(/^(\d+)x([\d,]+)(min|m|km)$/))) {
    const tiros = `${m[1]} x ${m[2]} ${m[3]}`;
    return inteiro('tiros', tiros, tiros, `${m[1]} tiros rápidos de ${m[2]} ${m[3]}, com 2 min de trote leve entre eles`);
  }
  throw new Error(`Treino de terça não reconhecido: ${texto}`);
}

export const SEMANAS = TABELA.trim().split('\n').map((linha) => {
  const [numero, resto] = linha.split(': ');
  const [terca, sexta] = resto.split(' | ');
  const livre = resto === 'livre';
  return {
    numero: Number(numero),
    livre, // sem treino marcado: nada conta como perdido
    terca: livre ? null : lerTerca(terca),
    sexta: livre || sexta === 'descanso' ? null : Number(sexta),
  };
});

/* ---------- datas ----------
   Datas são textos "AAAA-MM-DD". As contas usam UTC para o horário de verão
   ou o fuso do celular nunca pularem um dia. */

const DIA_MS = 86400000;
const emUTC = (iso) => Date.parse(`${iso}T00:00:00Z`);

export const somarDias = (iso, n) => new Date(emUTC(iso) + n * DIA_MS).toISOString().slice(0, 10);
export const diasEntre = (de, ate) => Math.round((emUTC(ate) - emUTC(de)) / DIA_MS);

export function hojeISO() {
  const d = new Date();
  const dois = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

const formatador = (opcoes) => {
  const f = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...opcoes });
  return (iso) => f.format(emUTC(iso));
};
const porExtenso = formatador({ weekday: 'long', day: 'numeric', month: 'long' });
export const dataLonga = (iso) => porExtenso(iso).replace('-feira', '');
export const dataCurta = formatador({ day: '2-digit', month: '2-digit' });
export const dataCompleta = formatador({ day: '2-digit', month: '2-digit', year: 'numeric' });

/* ---------- números ---------- */

export const formatarKm = (km) => km.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export function formatarTempo(seg) {
  const dois = (n) => String(n).padStart(2, '0');
  return [Math.floor(seg / 3600), Math.floor((seg % 3600) / 60), seg % 60].map(dois).join(':');
}

// Pace em segundos por km, ou null se faltar distância ou tempo.
export const calcularPace = (km, seg) => (km > 0 && seg > 0 ? seg / km : null);

export function formatarPace(segPorKm) {
  const s = Math.round(segPorKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/* ---------- treino de cada dia ---------- */

const FORCA = { tipo: 'forca', destaque: '20 a 30 min', km: null,
  passos: ['Agachamento', 'Afundo', 'Ponte de glúteo', 'Panturrilha', 'Prancha'].map((e) => `${e}: 3 séries`) };
const LIVRE = { tipo: 'livre', destaque: 'Sem plano', corrida: true, km: null, passos: [] };
const DESCANSO = { tipo: 'descanso', destaque: 'Sem treino', km: null, passos: [] };

const SEGUNDA = 0, TERCA = 1, QUARTA = 2, SEXTA = 4; // dias depois da segunda-feira da semana

// Devolve o treino da data, ou null se ela estiver fora das 40 semanas.
export function treinoDoDia(iso) {
  const dia = diasEntre(INICIO, iso);
  if (!(dia >= 0 && dia < TOTAL_SEMANAS * 7)) return null;
  const semana = SEMANAS[Math.floor(dia / 7)];
  const diaDaSemana = dia % 7;

  let treino;
  if (iso === PROVA) {
    treino = { tipo: 'maratona', destaque: '42,2 km', corrida: true, km: 42.2,
      passos: ['Dia da prova: 42,2 km', 'Comece no seu ritmo de maratona, sem acelerar na largada'] };
  } else if (semana.livre) {
    treino = LIVRE;
  } else if (diaDaSemana === SEGUNDA || diaDaSemana === QUARTA) {
    treino = FORCA;
  } else if (diaDaSemana === TERCA) {
    treino = { ...semana.terca, corrida: true, destaque: `${semana.terca.km} km` };
  } else if (diaDaSemana === SEXTA && semana.sexta) {
    treino = { tipo: 'longao', destaque: `${semana.sexta} km`, corrida: true, km: semana.sexta,
      passos: [`Corra ${semana.sexta} km em ritmo leve, de conversa`, 'Se precisar, caminhe 1 min a cada 10 min'] };
  } else {
    treino = DESCANSO;
  }
  const nome = TIPOS[treino.tipo];
  return { corrida: false, ...treino, iso, semana: semana.numero, nome,
    titulo: treino.detalhe ? `${nome}: ${treino.detalhe}` : nome, // ex.: "Tiros: 6 x 1 min"
    ehTreino: treino.tipo !== 'descanso' && treino.tipo !== 'livre' };
}

export const DIAS = Array.from({ length: TOTAL_SEMANAS * 7 }, (_, i) => treinoDoDia(somarDias(INICIO, i)));
