// Registros dos treinos. No site, ficam no celular (localStorage).
// Dentro do Claude, ficam na conta do Claude: um documento por dia, só a pessoa vê.
import { treinoDoDia, hojeISO } from './plano.js';
import { NO_CLAUDE, recurso } from './casa.js';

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

function lerDoCelular() {
  try {
    return limpar(JSON.parse(localStorage.getItem(CH_REGISTROS)));
  } catch {
    return {};
  }
}
const salvarNoCelular = () => localStorage.setItem(CH_REGISTROS, JSON.stringify(registros));

// Os registros ficam na memória. Cada mudança cria um objeto novo: quem guardou o anterior continua com ele.
let registros = NO_CLAUDE ? {} : lerDoCelular();
export const lerRegistros = () => registros;

// Junta as mudanças ao registro do dia. Valor undefined apaga o campo.
export function gravar(iso, mudancas) {
  registros = limpar({ ...registros, [iso]: { ...registros[iso], ...mudancas } });
  if (NO_CLAUDE) agendar(iso);
  else salvarNoCelular();
}

/* ---------- conta do Claude ---------- */

let colecao = null;         // data/users/<id>: privado, nem o dono do artefato vê
let aoFalhar = () => {};
const espera = new Map();   // dia -> relógio da gravação adiada (junta as letras digitadas numa gravação só)
const gravando = new Map(); // dia -> gravação em andamento
const deNovo = new Set();   // dias que mudaram enquanto gravavam
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

export const quandoFalhar = (funcao) => { aoFalhar = funcao; };

function explicarErro(erro) {
  if (erro?.code === 'quota_exceeded') return 'Acabou o espaço do app na sua conta do Claude.';
  if (erro?.code === 'resource_exhausted') return 'Muitas mudanças seguidas. Espere um pouco e confira o último registro.';
  if (['revoked', 'not_granted'].includes(erro?.code)) return 'O app perdeu o acesso aos seus registros. Feche e abra de novo.';
  return 'Não consegui salvar na sua conta do Claude. Confira a internet.';
}

const dosDocumentos = (snap) => limpar(Object.fromEntries(snap.docs.map((d) => [d.id, d.data()])));

// Lê todos os dias guardados. Espera a resposta do servidor, porque a cópia deste aparelho pode estar velha.
// Se o servidor demorar 10 s, usa a cópia (se houver) e avisa.
function buscar(avisarDemora) {
  return new Promise((resolve, reject) => {
    let ultima = null, fim = false, parar = () => {};
    const terminar = (acao) => { if (fim) return; fim = true; clearTimeout(relogio); parar(); acao(); };
    const relogio = setTimeout(() => {
      avisarDemora?.(Boolean(ultima));
      if (ultima) terminar(() => resolve(dosDocumentos(ultima)));
    }, 10000);
    parar = colecao.onSnapshot((snap) => {
      ultima = snap;
      if (!snap.metadata.fromCache) terminar(() => resolve(dosDocumentos(snap)));
    }, (erro) => terminar(() => (ultima ? resolve(dosDocumentos(ultima)) : reject(erro))));
    if (fim) parar();
  });
}

// Liga o app à conta do Claude e traz os registros. Falso se não houver conta ou acesso.
export async function conectar(avisarDemora) {
  const [db, user] = await Promise.all([recurso('db'), recurso('user')]);
  const id = await user?.id();
  if (!db || !id) return false;
  colecao = db.collection(`data/users/${id}`);
  registros = await buscar(avisarDemora);
  return true;
}

// Ao voltar para o app, traz o que mudou em outro aparelho. Diz se algo mudou.
export async function recarregar() {
  if (!colecao || espera.size || gravando.size) return false;
  const novos = await buscar().catch(() => null);
  if (!novos || espera.size || gravando.size || JSON.stringify(novos) === JSON.stringify(registros)) return false;
  registros = novos;
  return true;
}

async function enviar(iso, tentativa = 1) {
  const doc = colecao.doc(iso);
  const registro = registros[iso];
  try {
    await (registro ? doc.set(registro) : doc.delete());
  } catch (erro) {
    if (erro?.code !== 'unavailable' || tentativa > 1) throw erro;
    await pausa(800 + Math.random() * 800);
    await enviar(iso, 2);
  }
}

// Uma gravação por dia de cada vez, sempre com o valor mais recente.
async function escrever(iso) {
  espera.delete(iso);
  if (gravando.has(iso)) { deNovo.add(iso); return; }
  const tarefa = enviar(iso);
  gravando.set(iso, tarefa);
  try {
    await tarefa;
  } catch (erro) {
    aoFalhar(explicarErro(erro));
  } finally {
    gravando.delete(iso);
    if (deNovo.delete(iso)) escrever(iso);
  }
}

function agendar(iso) {
  if (!colecao) return;
  clearTimeout(espera.get(iso));
  espera.set(iso, setTimeout(() => escrever(iso), 500));
}

// Ao sair do app, grava na hora o que estava esperando.
export function gravarPendentes() {
  for (const [iso, relogio] of espera) { clearTimeout(relogio); escrever(iso); }
}

export function situacao(treino, registros, hoje = hojeISO()) {
  if (registros[treino.iso]?.feito) return 'feito';
  if (treino.tipo === 'descanso') return 'descanso';
  if (treino.tipo === 'livre') return 'pendente'; // dá para marcar, mas nunca conta como perdido
  return treino.iso < hoje ? 'perdido' : 'pendente';
}

/* ---------- chave da API ---------- */

// Dentro do Claude não há chave: o próprio Claude responde.
export const lerChave = () => (NO_CLAUDE ? '' : localStorage.getItem(CH_CHAVE) ?? '');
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

export async function restaurarBackup(backup) {
  const antigos = Object.keys(registros);
  registros = backup.registros;
  if (!NO_CLAUDE) { salvarNoCelular(); return; }
  if (!colecao) throw new Error('Sem acesso à sua conta do Claude.');
  // Grava dia por dia, e apaga os dias que não estão no backup.
  for (const iso of new Set([...antigos, ...Object.keys(registros)])) {
    clearTimeout(espera.get(iso));
    espera.delete(iso);
    await gravando.get(iso)?.catch(() => {});
    try {
      await enviar(iso);
    } catch (erro) {
      throw new Error(explicarErro(erro));
    }
  }
}
