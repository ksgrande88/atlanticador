import {showError} from './feedback.mjs';
// A proxy/login error can be HTML; never expose a JSON parser exception as UI feedback.
export async function controlResponse(response){
  const text=await response.text();let data;
  try{data=JSON.parse(text);}catch{
    const code=response.status,temporary=code>=500||code===408||code===429;
    const error=Error(`${temporary?'Não foi possível confirmar a operação com o servidor':'O servidor retornou uma resposta inesperada'} (HTTP ${code}). Confira o estado do efeito antes de tentar novamente.`);
    error.status=code;error.uncertain=true;showError(error);throw error;
  }
  if(!data||typeof data!=='object'||Array.isArray(data)){const error=Error('Resposta inválida do servidor. Atualize a lista de efeitos.');error.status=response.status;error.uncertain=true;throw error;}
  if(!response.ok){const error=Error(data.error||`Não foi possível concluir (HTTP ${response.status}).`);error.status=response.status;error.details=data;showError(error);throw error;}
  return data;
}
