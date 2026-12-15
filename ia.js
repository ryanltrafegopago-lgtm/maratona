// Pedidos ao Claude quando o app está aberto dentro dele. Usa a conta de quem está vendo:
// sem chave da API, e cada pedido conta no limite do plano, como uma mensagem no chat.
// O primeiro pedido de cada abertura mostra um aviso do Claude pedindo permissão.
import { recurso } from './casa.js';

function explicar(erro) {
  switch (erro?.code) {
    case 'not_granted': return 'O uso do Claude não foi permitido. Feche e abra o app de novo e toque em Permitir.';
    case 'rate_limited': return erro.reason === 'usage_limit'
      ? 'Você chegou ao limite de uso do seu plano do Claude. Tente de novo mais tarde.'
      : 'Muitos pedidos seguidos. Espere um minuto e tente de novo.';
    case 'session_expired': return 'Sua sessão no Claude terminou. Entre de novo na sua conta.';
    case 'image_rejected': return 'O Claude não aceitou essa imagem. Envie um print em PNG ou JPG.';
    case 'images_unavailable': return 'Aqui o Claude não recebe imagens. Digite a distância e o tempo.';
    case 'refused': return 'O Claude não respondeu a isso. Tente de outro jeito.';
    case 'invalid_json': case 'empty_completion': return 'Não consegui entender a resposta do Claude. Tente de novo.';
    case 'sampling_disabled': case 'not_declared': case 'capability_disabled': case 'capability_removed':
      return 'O Claude não está disponível nesta conta.';
    default: return 'O Claude não respondeu agora. Tente de novo daqui a pouco.';
  }
}

// Diz se dá para mandar imagens ao Claude nesta abertura.
export async function aceitaImagem() {
  const sample = await recurso('sample');
  const limites = await sample?.limits().catch(() => null);
  return Boolean(limites?.images);
}

// "json: true" devolve a resposta já lida como JSON. As outras opções vão direto ao Claude.
export async function pedirAoClaude(entrada, { json = false, ...opcoes } = {}) {
  if (!navigator.onLine) throw new Error('Você está sem internet. Tente de novo quando a conexão voltar.');
  const sample = await recurso('sample');
  if (!sample) throw new Error('O Claude não está disponível aqui. Abra o app pelo Claude, com a sua conta.');
  try {
    return await (json ? sample.json(entrada, opcoes) : sample(entrada, opcoes));
  } catch (erro) {
    throw Object.assign(new Error(explicar(erro)), { code: erro?.code });
  }
}
