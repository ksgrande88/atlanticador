import test from 'node:test';
import assert from 'node:assert/strict';
import {controlResponse} from '../frontend/src/control-response.mjs';
test('API preserva a resposta JSON válida e o erro de autorização',async()=>{
 assert.deepEqual(await controlResponse(new Response('{"status":"em_aprovacao"}',{headers:{'Content-Type':'application/json'}})),{status:'em_aprovacao'});
 await assert.rejects(controlResponse(new Response('{"error":"Sem autorização."}',{status:403})),error=>error.status===403&&error.message==='Sem autorização.');
});
test('HTML do proxy é tratado sem expor corpo ou erro de parsing e sem afirmar sucesso',async()=>{
 await assert.rejects(controlResponse(new Response('<!DOCTYPE html><h1>Bad gateway</h1>',{status:502,headers:{'Content-Type':'text/html'}})),error=>error.status===502&&error.uncertain===true&&/HTTP 502/.test(error.message)&&!/DOCTYPE|Unexpected token/.test(error.message));
 await assert.rejects(controlResponse(new Response('<html>Login externo</html>',{status:200})),error=>error.uncertain===true&&/resposta inesperada/.test(error.message));
});
test('respostas vazias e formatos inesperados são recusados',async()=>{
 for(const value of ['', 'null', '[]'])await assert.rejects(controlResponse(new Response(value)),error=>error.uncertain===true);
});
