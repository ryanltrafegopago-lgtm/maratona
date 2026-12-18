// Comemoração ao marcar um treino como feito.
import { formatarKm, formatarTempo, formatarPace, calcularPace } from './plano.js';
import { h } from './tela.js';

const janela = document.querySelector('#festa');
const TITULOS = { leve: 'Corrida feita', longao: 'Longão feito', tiros: 'Tiros feitos', forte: 'Ritmo forte feito',
  rm: 'Ritmo de maratona feito', forca: 'Força feita', livre: 'Treino feito', descanso: 'Descanso feito', maratona: 'Você é maratonista' };

export const placa = (texto, falta = false) => h('span', { class: `placa ${falta ? 'falta' : ''}`, 'aria-hidden': 'true' }, texto);

// Barra de XP. "de" permite animar a partir do valor anterior.
export function barra(fracao, de = fracao) {
  const cheio = h('i');
  cheio.style.transform = `scaleX(${de})`;
  if (de !== fracao) setTimeout(() => { cheio.style.transform = `scaleX(${fracao})`; }, 350);
  return h('div', { class: 'barra', 'aria-hidden': 'true' }, cheio);
}

export function festejar(treino, registro, antes, depois, mudou) {
  if (mudou.xp <= 0) return;
  const { nivel } = depois;
  const pace = calcularPace(registro.km, registro.seg);
  const corrida = treino.corrida && registro.km
    ? `${formatarKm(registro.km)} km${pace ? ` em ${formatarTempo(registro.seg)}, ritmo de ${formatarPace(pace)} min/km` : ''}`
    : treino.tipo === 'descanso' ? 'Recuperar também é treinar.' : null;

  const novidade = (selo, titulo, detalhe) => h('div', { class: 'novidade' }, placa(selo), h('div', {}, titulo, h('small', {}, detalhe)));
  const novidades = [
    mudou.subiu && novidade(String(nivel.numero), nivel.nome, 'Você subiu de nível'),
    mudou.semanaCompleta && novidade('4/4', `Semana ${treino.semana} completa`, 'Bônus de 50 XP incluído'),
    // A primeira semana completa já aparece na linha de cima.
    ...mudou.novas.filter((q) => !(mudou.semanaCompleta && q.placa === '4/4')).map((q) => novidade(q.placa, q.nome, 'Nova conquista')),
  ].filter(Boolean);

  const tela = h('canvas', { 'aria-hidden': 'true' });
  janela.replaceChildren(...[
    novidades.length > 0 && tela,
    h('h1', { id: 'festa-titulo', tabindex: -1, autofocus: true }, TITULOS[treino.tipo]),
    h('p', { class: `ganho ${mudou.xp > 999 ? 'longo' : ''}` }, `+${mudou.xp}`, h('small', {}, ' XP')),
    corrida && h('p', { class: 'corrida' }, corrida),
    h('div', { class: 'nivel' },
      h('div', { class: 'linha-titulo' }, h('h2', {}, `Nível ${nivel.numero}: ${nivel.nome}`)),
      barra(nivel.fracao, mudou.subiu ? 0 : antes.nivel.fracao),
      h('p', { class: 'suave' }, nivel.proximo ? `Faltam ${nivel.falta} XP para ${nivel.proximo}` : 'Nível máximo')),
    novidades.length > 0 && h('div', { class: 'novidades' }, novidades),
    h('button', { class: 'botao', type: 'button', onclick: () => janela.close() }, 'Continuar'),
  ].filter(Boolean));
  if (!janela.open) janela.showModal();
  navigator.vibrate?.(novidades.length ? [40, 60, 90] : 40);
  if (novidades.length) soltarConfete(tela);
}

function soltarConfete(tela) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const escala = devicePixelRatio || 1;
  const L = innerWidth, A = innerHeight;
  tela.width = L * escala;
  tela.height = A * escala;
  const ctx = tela.getContext('2d');
  ctx.scale(escala, escala);
  const cores = ['#192853', '#ecf4f7', '#ffffff', '#40548f'];
  const papeis = Array.from({ length: 90 }, (_, i) => ({
    x: L / 2, y: A * 0.35, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 3,
    giro: Math.random() * 6, vg: (Math.random() - 0.5) * 0.3, t: 6 + Math.random() * 7, cor: cores[i % cores.length],
  }));
  const inicio = performance.now();
  let anterior = inicio;
  const quadro = (agora) => {
    const dt = Math.min(3, (agora - anterior) / 16.7);
    anterior = agora;
    ctx.clearRect(0, 0, L, A);
    if (agora - inicio > 2600 || !tela.isConnected || !janela.open) return;
    ctx.globalAlpha = Math.min(1, (2600 - (agora - inicio)) / 600);
    for (const p of papeis) {
      p.vy += 0.32 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.giro += p.vg * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.giro);
      ctx.fillStyle = p.cor;
      ctx.fillRect(-p.t / 2, -p.t / 4, p.t, p.t / 2);
      ctx.restore();
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
