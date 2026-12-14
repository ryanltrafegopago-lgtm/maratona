// Plano de treino: dados e regras, sem nada de tela.
// Para mudar o plano, edite a tabela abaixo (semana: segunda km | quarta | sexta km).

export const INICIO = '2026-12-14';
export const PROVA = '2027-09-19';
export const TOTAL_SEMANAS = 40;

const TABELA = `
1: 5 | leve 5 | 8
2: 5 | 6x1min | 9
3: 6 | 8x1min | 10
4: 5 | leve 5 | 8
5: 6 | 6x2min | 10
6: 6 | 8x2min | 11
7: 7 | forte 15min | 12
8: 5 | leve 6 | 9
9: 7 | 6x3min | 12
10: 7 | forte 20min | 13
11: 8 | 5x4min | 15
12: 6 | leve 6 | 10
13: 7 | 4x800m | 12
14: 8 | forte 20min | 14
15: 8 | 5x800m | 15
16: 6 | leve 6 | 11
17: 8 | forte 25min | 16
18: 8 | 6x800m | 17
19: 9 | forte 30min | 18
20: 7 | leve 7 | 13
21: 9 | 4x1,6km | 18
22: 9 | forte 30min | 19
23: 6 | leve 5 | 21
24: 6 | leve 6 | 12
25: 8 | RM 8 | 16
26: 9 | 5x1km | 18
27: 9 | RM 10 | 20
28: 8 | leve 8 | 15
29: 10 | 6x1km | 22
30: 10 | RM 12 | 24
31: 10 | forte 40min | 26
32: 8 | leve 8 | 19
33: 10 | RM 13 | 28
34: 10 | 5x1,6km | 30
35: 8 | leve 10 | 22
36: 10 | RM 14 | 25
37: 8 | RM 10 | 32
38: 8 | RM 10 | 22
39: 6 | RM 6 | 13
40: 5 | leve 3 | descanso
`;

export const SEMANAS = TABELA.trim().split('\n').map((linha) => {
  const [numero, resto] = linha.split(': ');
  const [segunda, quarta, sexta] = resto.split(' | ');
  return {
    numero: Number(numero),
    segunda: Number(segunda),
    quarta,
    sexta: sexta === 'descanso' ? null : Number(sexta),
  };
});

export const TIPOS = {
  leve: 'Corrida leve',
  longao: 'Longão',
  tiros: 'Tiros',
  forte: 'Ritmo forte',
  rm: 'Ritmo de maratona',
  maratona: 'Maratona',
  forca: 'Força',
  descanso: 'Descanso',
};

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

const TROTE = '10 min de trote leve';
const SEM_TROTE = 'Anote só a parte principal, sem os 10 min de trote antes e depois.';

function treinoDeQuarta(texto) {
  const base = { corrida: true };
  let m;

  if ((m = texto.match(/^leve (\d+)$/))) {
    return { ...base, tipo: 'leve', destaque: `${m[1]} km`, km: Number(m[1]), ajuda: SEM_TROTE,
      passos: [TROTE, `${m[1]} km leves, em ritmo de conversa`, TROTE] };
  }
  if ((m = texto.match(/^RM (\d+)$/))) {
    return { ...base, tipo: 'rm', destaque: `${m[1]} km`, km: Number(m[1]), ajuda: SEM_TROTE,
      passos: [TROTE, `${m[1]} km em ritmo de maratona`, TROTE] };
  }
  if ((m = texto.match(/^forte (\d+)min$/))) {
    return { ...base, tipo: 'forte', destaque: `${m[1]} min`, km: null,
      ajuda: `Treino por tempo: anote a distância que você fez nos ${m[1]} min fortes.`,
      passos: [TROTE, `${m[1]} min contínuos em ritmo forte`, TROTE] };
  }
  if ((m = texto.match(/^(\d+)x([\d,]+)(min|m|km)$/))) {
    const vezes = Number(m[1]);
    const valor = Number(m[2].replace(',', '.'));
    const porTempo = m[3] === 'min';
    const km = porTempo ? null : Math.round(vezes * valor * (m[3] === 'm' ? 1 : 1000)) / 1000;
    const medida = `${m[2]} ${m[3]}`;
    return { ...base, tipo: 'tiros', destaque: `${vezes} x ${medida}`, km,
      ajuda: porTempo
        ? 'Treino por tempo: anote a distância somada dos tiros, sem os trotes.'
        : 'Anote a soma dos tiros, sem os trotes.',
      passos: [TROTE, `${vezes} tiros rápidos de ${medida}, com 2 min de trote leve entre eles`, TROTE] };
  }
  throw new Error(`Treino de quarta não reconhecido: ${texto}`);
}

const FORCA = {
  tipo: 'forca', destaque: '20 a 30 min', corrida: false, km: null,
  passos: ['Agachamento', 'Afundo', 'Ponte de glúteo', 'Panturrilha', 'Prancha'].map((e) => `${e}: 3 séries`),
};
const DESCANSO = { tipo: 'descanso', destaque: 'Sem treino', corrida: false, km: null, passos: [] };

// Devolve o treino da data, ou null se ela estiver fora das 40 semanas.
export function treinoDoDia(iso) {
  const dia = diasEntre(INICIO, iso);
  if (!(dia >= 0 && dia < TOTAL_SEMANAS * 7)) return null;
  const semana = SEMANAS[Math.floor(dia / 7)];
  const diaDaSemana = dia % 7; // 0 = segunda

  let treino;
  if (iso === PROVA) {
    treino = { tipo: 'maratona', destaque: '42,2 km', corrida: true, km: 42.2,
      passos: ['Dia da prova: 42,2 km', 'Comece no seu ritmo de maratona, sem acelerar na largada'] };
  } else if (diaDaSemana === 0) {
    treino = { tipo: 'leve', destaque: `${semana.segunda} km`, corrida: true, km: semana.segunda,
      passos: [`Corra ${semana.segunda} km em ritmo de conversa`, 'Se não conseguir falar frases inteiras, diminua o ritmo'] };
  } else if (diaDaSemana === 2) {
    treino = treinoDeQuarta(semana.quarta);
  } else if (diaDaSemana === 4 && semana.sexta) {
    treino = { tipo: 'longao', destaque: `${semana.sexta} km`, corrida: true, km: semana.sexta,
      passos: [`Corra ${semana.sexta} km em ritmo leve`, 'Mantenha o mesmo ritmo confortável do começo ao fim'] };
  } else if (diaDaSemana === 1 || diaDaSemana === 5) {
    treino = FORCA;
  } else {
    treino = DESCANSO;
  }
  return { ...treino, iso, semana: semana.numero, nome: TIPOS[treino.tipo], ehTreino: treino.tipo !== 'descanso' };
}

export const DIAS = Array.from({ length: TOTAL_SEMANAS * 7 }, (_, i) => treinoDoDia(somarDias(INICIO, i)));
