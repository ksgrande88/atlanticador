// A tab remains bound to its original workspace when another tab changes environments.
export function bindWorkspace(identity){
 if(!identity)return;
 const original=window.fetch.bind(window);
 window.fetch=(input,options={})=>{
  const url=new URL(input instanceof Request?input.url:String(input),location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return original(input,options);
  const headers=new Headers(options.headers||(input instanceof Request?input.headers:undefined));
  headers.set('X-Atlanticador-Workspace',identity);
  return original(input,{...options,headers});
 };
}
