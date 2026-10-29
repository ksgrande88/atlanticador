import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync,inflateSync} from 'node:zlib';
import {normalizeCrop,exportDimensions,exportSubset,snapshotKML,geoTransform,encodeGeoTIFF} from '../frontend/src/map-export-core.mjs';
const fixture=()=>({nodes:[{id:'root',type:'group',name:'DIREx',parent:null,visible:true},{id:'g',type:'group',name:'Grupo & teste',parent:'root',visible:true},{id:'p',type:'point',name:'Ponto',parent:'g',visible:true,style:{color:'#123456',fill:'#ffffff',screenSize:40,sizeMode:'screen'}},{id:'off',type:'line',parent:'g',visible:false,style:{}},{id:'other',type:'area',parent:'root',visible:true,style:{}}],features:[{id:'a',layerId:'p',name:'A < B',description:'<b>Local</b>',vertices:[{coord:[-45,-23]}],badges:{x:[-40,-20]}},{id:'b',layerId:'off',vertices:[{coord:[0,0]},{coord:[1,1]}]},{id:'c',layerId:'other',rings:[[{coord:[0,0]},{coord:[1,0]},{coord:[1,1]}]]}]});
test('resolução mantém proporção e limita memória/dimensões sem produzir imagem vazia',()=>{
 assert.deepEqual(exportDimensions(1200,800,4096),{width:4096,height:2730});
 const large=exportDimensions(390,700,8192);assert(large.width*large.height<=24000000);assert(large.height<=8192);assert(Math.abs(large.width/large.height-390/700)<.001);
 assert.throws(()=>exportDimensions(0,10,2048));
});
test('KMZ usa camadas visíveis ou seleção hierárquica, sem alterar a cena ou incluir ocultas',()=>{
 const scene=fixture(),before=structuredClone(scene);assert.equal(exportSubset(scene).features.length,2);
 const selected=exportSubset(scene,new Set(['g']));assert.deepEqual(selected.features.map(f=>f.id),['a']);assert.deepEqual(selected.nodes.map(n=>n.id),['root','g','p']);
 assert.equal(exportSubset(scene,new Set()).features.length,0);assert.deepEqual(scene,before);
});
test('KML mantém árvore, coordenadas originais, geometria, descrições e ícones locais escapados',()=>{
 const scene=exportSubset(fixture()),kml=snapshotKML(scene,new Map([['p','files/symbol.png']]),{featureScale:2});
 assert(kml.includes('Grupo &amp; teste'));assert(kml.includes('A &lt; B'));assert(kml.includes('&lt;b&gt;Local&lt;/b&gt;'));
 assert(kml.includes('<href>files/symbol.png</href>'));assert(kml.includes('<coordinates>-45,-23,0</coordinates>'));assert(!kml.includes('-40,-20'));
 assert(kml.includes('<scale>2.5</scale>'));assert(kml.includes('<Polygon>'));assert(!kml.includes('<LineString>'));
});
test('transformação GeoTIFF conserva rotação e mapeia cantos de pixels em metros',()=>{
 const transform=geoTransform({x:100,y:500},{x:300,y:600},{x:150,y:300},100,100);
 assert.deepEqual(transform.slice(0,8),[2,.5,0,100,1,-2,0,500]);
 assert.equal(transform[0]*100+transform[3],300);assert.equal(transform[4]*100+transform[7],600);
});
test('GeoTIFF possui RGBA, EPSG3857, PixelIsArea e strip Deflate recuperável',()=>{
 const pixels=new Uint8Array(4*3*4).map((_,i)=>i),transform=geoTransform({x:1,y:9},{x:5,y:9},{x:1,y:6},4,3);
 const tiff=encodeGeoTIFF({width:4,height:3,pixels,transform},deflateSync),v=new DataView(tiff.buffer,tiff.byteOffset,tiff.byteLength),tags=new Map();
 assert.equal(v.getUint16(2,true),42);const count=v.getUint16(8,true);
 for(let i=0;i<count;i++){const p=10+i*12;tags.set(v.getUint16(p,true),{type:v.getUint16(p+2,true),count:v.getUint32(p+4,true),value:v.getUint32(p+8,true)});}
 assert.equal(tags.get(259).value,8);assert.equal(tags.get(338).value,2);
 const geo=tags.get(34735).value;assert.deepEqual(Array.from({length:16},(_,i)=>v.getUint16(geo+i*2,true)),[1,1,1,3,1024,0,1,1,1025,0,1,1,3072,0,1,3857]);
 const matrix=tags.get(34264).value;assert.deepEqual(Array.from({length:16},(_,i)=>v.getFloat64(matrix+i*8,true)),transform);
 assert.deepEqual(new Uint8Array(inflateSync(tiff.subarray(tags.get(273).value,tags.get(273).value+tags.get(279).value))),pixels);
 assert.throws(()=>encodeGeoTIFF({width:4,height:3,pixels:new Uint8Array(0),transform}));
});

test('recorte normalizado preserva a área inteira e limita retângulos ao mapa',()=>{
 assert.deepEqual(normalizeCrop({x:1000,y:600}),{x:0,y:0,width:1000,height:600});
 assert.deepEqual(normalizeCrop({x:1000,y:600},{x:800,y:500,width:400,height:200}),{x:800,y:500,width:200,height:100});
 assert.throws(()=>normalizeCrop({x:1000,y:600},{x:0,y:0,width:0,height:200}));
});

test('KMZ conserva condição oficial e selo independente, sem deslocar a tropa',()=>{
 const scene=exportSubset(fixture());Object.assign(scene.nodes.find(n=>n.id==='p'),{officialId:'a'.repeat(32),officialState:{damage:20,condition:'degradado',revision:2}});
 const kml=snapshotKML(scene,new Map(),{statusIcons:new Map([['remaining-80','files/remaining-80.png']])});
 assert(kml.includes('name="atl_id"'));assert(kml.includes('name="atl_damage"><value>20'));
 assert(kml.includes('name="atl_revision"><value>2'));assert(kml.includes('name="atl_status_overlay"'));
 assert(kml.includes('<href>files/remaining-80.png</href>'));assert(!kml.includes('-40,-20'));
});

 test('transparency affects lines and areas; size affects point symbols only',()=>{
 const scene=fixture();scene.nodes.find(n=>n.id==='off').visible=true;
 const kml=snapshotKML(scene,new Map(),{featureScale:3,opacity:0});
 const point=kml.match(/<Placemark><name>A &lt; B<\/name>[\s\S]*?<\/Placemark>/)[0];
 assert(point.includes('<IconStyle><color>ff563412</color><scale>3.75</scale>'));
 assert(point.includes('<LabelStyle><color>ff382616</color><scale>3</scale>'));
 const line=kml.match(/<Placemark><name><\/name>[\s\S]*?<LineString>[\s\S]*?<\/Placemark>/)[0];
 assert(line.includes('<LineStyle><color>00382616</color>'));
 assert(line.includes('<LabelStyle><color>00382616</color><scale>1</scale>'));
 assert(kml.includes('<PolyStyle><color>00382616</color>'));
 });
