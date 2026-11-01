// Private, account/permission-scoped cache. Never stores sessions or credentials.
const DB='atlanticador-map-v12',STORE='baselines',MAX_AGE=7*86400000;
export function createMapCache(user){
 const scope=JSON.stringify([user.login,user.party,[...(user.allowed_sources||[])].sort()]);
 let opened;
 function database(){return opened??=new Promise((resolve,reject)=>{
  const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Cache ocupado'));
 });}
 async function operation(source,mode,action){try{
  const db=await database();return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,mode),request=action(tx.objectStore(STORE),scope+'|'+source);
   tx.oncomplete=()=>resolve(request?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
 }catch{return null;}}
 return {
  async get(source){if(!user.allowed_sources?.includes(source))return null;const record=await operation(source,'readonly',(s,k)=>s.get(k));return record?.schema===1&&Date.now()-record.savedAt<MAX_AGE?record:null;},
  put(source,value){return operation(source,'readwrite',(s,k)=>s.put({...value,schema:1,savedAt:Date.now()},k));},
  clear(){return Promise.all((user.allowed_sources||[]).map(source=>operation(source,'readwrite',(s,k)=>s.delete(k))));}
 };
}
