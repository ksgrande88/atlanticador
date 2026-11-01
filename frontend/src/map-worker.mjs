import '../vendor/fflate/fflate.js';
// Archive inflation is independent of DOM parsing and image sanitization.
self.onmessage=async({data:{id,buffer}})=>{
 try{
  const MAX=20*1024*1024;let total=0;
  if(buffer.byteLength>MAX)throw Error('Limite de importação: 20 MB.');
  const files=self.fflate.unzipSync(new Uint8Array(buffer),{filter:entry=>{
   total+=entry.originalSize;if(total>MAX||entry.originalSize>MAX)throw Error('KMZ descompactado excede 20 MB.');
   return /\.(kml|png|svg)$/i.test(entry.name);
  }});
  self.postMessage({id,files},Object.values(files).map(file=>file.buffer));
 }catch(error){self.postMessage({id,error:error.message});}
};
