let worker,next=0;const pending=new Map();
export async function unpackMap(file){
 if(typeof Worker==='undefined')return null;
 try{
  if(!worker){worker=new Worker(new URL('./map-worker.mjs',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>{const task=pending.get(data.id);if(!task)return;clearTimeout(task.timer);pending.delete(data.id);data.error?task.reject(Error(data.error)):task.resolve(data.files);};
   worker.onerror=()=>{worker.terminate();worker=null;for(const task of pending.values()){clearTimeout(task.timer);task.reject(Error('Processamento indisponível'));}pending.clear();};
  }
  const buffer=await file.arrayBuffer(),id=++next;
  return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error('Tempo de leitura excedido'));},30000);pending.set(id,{resolve,reject,timer});worker.postMessage({id,buffer},[buffer]);});
 }catch{return null;} // The original checked reader remains the compatibility fallback.
}
