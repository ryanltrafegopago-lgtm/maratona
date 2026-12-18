// Regras do jogo: XP, níveis, sequência e conquistas.
// Nada disso é salvo à parte. Tudo é calculado a partir dos registros, então marcar,
// desmarcar e importar um backup sempre dão o resultado certo.
import { DIAS, SEMANAS, hojeISO } from './plano.js';

export const XP_TEMPO = 10;   // corrida com o tempo anotado
export const XP_SEMANA = 50;  // semana com todos os treinos feitos
const XP_FIXO = { tiros: 80, forte: 80, forca: 30, livre: 50, descanso: 10, maratona: 1000 };

// O XP vem da distância planejada, não da corrida: correr além do plano não rende mais pontos.
export const xpDoTreino = (treino) => XP_FIXO[treino.tipo] ?? treino.km * 10;

// Os níveis contam uma maratona, da largada à chegada.
const NIVEIS = ['Largada', 'Aquecimento', 'Trote firme', 'Fôlego novo', 'Perna forte', 'Meia distância',
  'Fundista', 'Asfalto quente', 'Motor a diesel', 'Quilômetro 35', 'Reta final', 'Linha de chegada'];
// Escala feita para o último nível chegar só com a maratona: o plano inteiro rende cerca de 17.500 XP.
const xpParaNivel = (n) => 130 * n * (n - 1); // 0, 260, 780, 1560, 2600…

function nivelDe(xp) {
  let n = 1;
  while (n < NIVEIS.length && xp >= xpParaNivel(n + 1)) n++;
  const inicio = xpParaNivel(n);
  const ultimo = n === NIVEIS.length;
  const fim = ultimo ? null : xpParaNivel(n + 1);
  return { numero: n, nome: NIVEIS[n - 1], fim, falta: ultimo ? 0 : fim - xp,
    proximo: ultimo ? null : NIVEIS[n], fracao: ultimo ? 1 : (xp - inicio) / (fim - inicio) };
}

// placa: o que vai escrito no número de peito. valor: quanto já foi feito. meta: quanto precisa.
const CONQUISTAS = [
  { placa: '1ª', nome: 'Primeira corrida', meta: 1, valor: (c) => c.corridas },
  { placa: '4/4', nome: 'Semana completa', meta: 1, valor: (c) => c.semanasCompletas },
  { placa: '10', nome: '10 treinos seguidos', meta: 10, valor: (c) => c.recorde },
  { placa: 'ZZZ', nome: '8 descansos marcados', meta: 8, valor: (c) => c.descansos },
  { placa: '100', nome: '100 km somados', meta: 100, valor: (c) => Math.floor(c.km) },
  { placa: '15K', nome: 'Longão de 15 km', meta: 15, valor: (c) => c.maiorLongao },
  { placa: '4x', nome: '4 semanas completas', meta: 4, valor: (c) => c.semanasCompletas },
  { placa: 'V10', nome: '10 treinos de velocidade', meta: 10, valor: (c) => c.velocidade },
  { placa: 'AB', nome: '10 anotações escritas', meta: 10, valor: (c) => c.notas },
  { placa: '25', nome: '25 treinos seguidos', meta: 25, valor: (c) => c.recorde },
  { placa: '21K', nome: 'Longão de 21 km', meta: 21, valor: (c) => c.maiorLongao },
  { placa: '500', nome: '500 km somados', meta: 500, valor: (c) => Math.floor(c.km) },
  { placa: '12x', nome: '12 semanas completas', meta: 12, valor: (c) => c.semanasCompletas },
  { placa: '30K', nome: 'Longão de 30 km', meta: 30, valor: (c) => c.maiorLongao },
  { placa: '42K', nome: 'Maratonista', meta: 1, valor: (c) => c.maratona },
];

// Num dia livre, só conta como corrida se eu anotei distância ou tempo.
export const foiCorrida = (dia, r) => dia.corrida && (dia.tipo !== 'livre' || Boolean(r.km || r.seg));

export function calcularJogo(registros, hoje = hojeISO()) {
  const c = { xp: 0, corridas: 0, km: 0, maiorLongao: 0, descansos: 0, velocidade: 0,
    notas: 0, maratona: 0, sequencia: 0, recorde: 0, semanasCompletas: 0 };

  for (const dia of DIAS) {
    const r = registros[dia.iso];
    const feito = Boolean(r?.feito);
    if (r?.nota) c.notas++;
    if (feito) {
      c.xp += xpDoTreino(dia);
      if (foiCorrida(dia, r)) {
        c.corridas++;
        c.km += r.km ?? 0;
        if (r.seg) c.xp += XP_TEMPO;
      }
      if (dia.tipo === 'descanso') c.descansos++;
      if (['tiros', 'forte', 'rm'].includes(dia.tipo)) c.velocidade++;
      if (dia.tipo === 'longao') c.maiorLongao = Math.max(c.maiorLongao, dia.km);
      if (dia.tipo === 'maratona') c.maratona = 1;
    }
    // Descanso e dia livre não quebram a sequência, e o treino de hoje só conta depois de feito.
    if (dia.iso <= hoje && (dia.ehTreino || (dia.tipo === 'livre' && feito))) {
      if (feito) c.recorde = Math.max(c.recorde, ++c.sequencia);
      else if (dia.iso < hoje) c.sequencia = 0;
    }
  }

  for (const { numero } of SEMANAS) if (semanaDoJogo(numero, registros).completa) c.semanasCompletas++;
  c.xp += c.semanasCompletas * XP_SEMANA;

  return { ...c, nivel: nivelDe(c.xp), conquistas: CONQUISTAS.map(({ valor, ...q }) => {
    const atual = Math.min(q.meta, valor(c));
    return { ...q, atual, ganha: atual >= q.meta };
  }) };
}

export function semanaDoJogo(numero, registros) {
  const treinos = DIAS.slice((numero - 1) * 7, numero * 7).filter((d) => d.ehTreino);
  const feitos = treinos.filter((d) => registros[d.iso]?.feito).length;
  return { treinos, feitos, completa: treinos.length > 0 && feitos === treinos.length };
}

// O que mudou entre dois momentos, para a comemoração.
export function compararJogo(antes, depois) {
  return {
    xp: depois.xp - antes.xp,
    subiu: depois.nivel.numero > antes.nivel.numero,
    semanaCompleta: depois.semanasCompletas > antes.semanasCompletas,
    novas: depois.conquistas.filter((q, i) => q.ganha && !antes.conquistas[i].ganha),
  };
}
