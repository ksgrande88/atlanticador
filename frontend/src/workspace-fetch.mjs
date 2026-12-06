// A tab remains bound to its original workspace when another tab changes environments.
const pending=new Set();
let trackWrites=false;
export function trackWorkspaceWrites(){trackWrites=true;}
export async function flushWorkspaceWrites(){while(pending.size)await Promise.allSettled([...pending]);}
export function bindWorkspace(identity){
 if(!identity)return;
 const original=window.fetch.bind(window);
 window.fetch=(input,options={})=>{
  const url=new URL(input instanceof Request?input.url:String(input),location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return original(input,options);
  const headers=new Headers(options.headers||(input instanceof Request?input.headers:undefined));
  headers.set('X-Atlanticador-Workspace',identity);
  const request=original(input,{...options,headers});
  const method=String(options.method||(input instanceof Request?input.method:'GET')).toUpperCase();
  if(trackWrites&&!['GET','HEAD'].includes(method)&&url.pathname!=='/api/online/save'){
   // Read the response clone as well: the server may still be streaming its result.
   const complete=request.then(async response=>{await response.clone().arrayBuffer();});
   pending.add(complete);complete.then(()=>pending.delete(complete),()=>pending.delete(complete));
  }
  return request;
 };
}
