// Chamada à API da Anthropic, usada pelo chat e pela leitura de prints.
// Vai direto do celular, com a chave salva nele.
import { lerChave } from './dados.js';

const MODELO = 'claude-haiku-5-5';

function explicarErro(status, corpo) {
  const detalhe = corpo?.error?.message ?? '';
  if (status === 402 || /credit balance/i.test(detalhe)) return 'Sua conta da API está sem créditos. Para usar o app do Claude no lugar dela, remova a chave em Configurações.';
  if (status === 401) return 'A chave da API não foi aceita. Confira em Configurações.';
  if (status === 403) return 'Essa chave não tem permissão para usar a API.';
  if (status === 429) return 'Limite de uso atingido. Espere um minuto e tente de novo.';
  if (status >= 500) return 'A API está fora do ar no momento. Tente de novo daqui a pouco.';
  return `A API recusou o pedido (erro ${status}). ${detalhe}`;
}

// Devolve o texto da resposta. Em caso de problema, lança um erro com mensagem pronta para mostrar.
// "formato" é opcional: um esquema JSON que a resposta tem de seguir.
export async function chamarApi({ instrucoes, mensagens, esforco, formato }) {
  if (!navigator.onLine) throw new Error('Você está sem internet. Tente de novo quando a conexão voltar.');

  let resposta, corpo;
  try {
    resposta = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': lerChave(),
        'anthropic-version': '2026-10-21',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 4000, // inclui o raciocínio do modelo
        output_config: { effort: esforco, ...(formato && { format: { type: 'json_schema', schema: formato } }) },
        system: instrucoes,
        messages: mensagens,
      }),
      signal: AbortSignal.timeout(60000),
    });
    corpo = await resposta.json().catch(() => null);
  } catch (erro) {
    throw new Error(erro.name === 'TimeoutError'
      ? 'A resposta demorou demais. Tente de novo.'
      : 'Não consegui falar com a API. Confira sua internet e tente de novo.');
  }
  if (!resposta.ok) throw new Error(explicarErro(resposta.status, corpo));
  if (corpo?.stop_reason === 'refusal') throw new Error('O assistente não pode responder a isso. Tente de outro jeito.');

  const texto = (corpo?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (!texto) throw new Error('A resposta veio vazia. Tente de novo.');
  return texto;
}
