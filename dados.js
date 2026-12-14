// Tudo o que fica salvo no celular (localStorage).
import { treinoDoDia, hojeISO } from './plano.js';

const CH_REGISTROS = 'maratona.registros';
const CH_CHAVE = 'maratona.chave-api'; // separada dos registros: nunca entra no backup

/* ---------- registros ----------
   Formato: { "2026-12-14": { feito: true, km: 5, seg: 1800, nota: "..." } } */

// Aceita só dias do plano e valores válidos (serve para o que está salvo e para backups importados).
function limpar(bruto) {
  const limpos = {};
  if (!bruto || typeof bruto !== 'object') return limpos;
  for (const [iso, r] of Object.entries(bruto)) {
    if (!r || typeof r !== 'object' || !/^\d{4}-\d\d-\d\d$/.test(iso) || !treinoDoDia(iso)) continue;
    const novo = {};
    if (r.feito === true) novo.feito = true;
    if (typeof r.km === 'number' && r.km > 0 && r.km < 200) novo.km = r.km;
    if (Number.isInteger(r.seg) && r.seg > 0 && r.seg < 360000) novo.seg = r.seg;
    if (typeof r.nota === 'string' && r.nota.trim()) novo.nota = r.nota.slice(0, 1000);
    if (Object.keys(novo).length) limpos[iso] = novo;
  }
  return limpos;
}

export function lerRegistros() {
  try {
    return limpar(JSON.parse(localStorage.getItem(CH_REGISTROS)));
  } catch {
    return {};
  }
}

const salvarTudo = (registros) => localStorage.setItem(CH_REGISTROS, JSON.stringify(registros));

// Junta as mudanças ao registro do dia. Valor undefined apaga o campo.
export function gravar(iso, mudancas) {
  const registros = lerRegistros();
  registros[iso] = { ...registros[iso], ...mudancas };
  salvarTudo(limpar(registros));
}

export function situacao(treino, registros, hoje = hojeISO()) {
  if (registros[treino.iso]?.feito) return 'feito';
  if (!treino.ehTreino) return 'descanso';
  return treino.iso < hoje ? 'perdido' : 'pendente';
}

/* ---------- chave da API ---------- */

export const lerChave = () => localStorage.getItem(CH_CHAVE) ?? '';
export const salvarChave = (chave) => localStorage.setItem(CH_CHAVE, chave);
export const apagarChave = () => localStorage.removeItem(CH_CHAVE);

/* ---------- backup ---------- */

export function criarBackup() {
  const conteudo = { app: 'minha-maratona', versao: 1, exportadoEm: hojeISO(), registros: lerRegistros() };
  return new File([JSON.stringify(conteudo, null, 2)], `maratona-backup-${hojeISO()}.json`, { type: 'application/json' });
}

export async function lerBackup(arquivo) {
  let dados;
  try {
    dados = JSON.parse(await arquivo.text());
  } catch {
    throw new Error('Esse arquivo não é um backup válido.');
  }
  if (dados?.app !== 'minha-maratona') throw new Error('Esse arquivo não é um backup deste app.');
  return { data: dados.exportadoEm, registros: limpar(dados.registros) };
}

export const restaurarBackup = (backup) => salvarTudo(backup.registros);
