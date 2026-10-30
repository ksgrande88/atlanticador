// Compare public confirmed templates directly with the application's KML importer.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,relative,isAbsolute} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const point='<Point><coordinates>-43,-22</coordinates></Point>',polygon='<Polygon><outerBoundaryIs><LinearRing><coordinates>-44,-23 -42,-23 -42,-21 -44,-23</coordinates></LinearRing></outerBoundaryIs><innerBoundaryIs><LinearRing><coordinates>-43.5,-22.8 -43,-22.8 -43,-22.5 -43.5,-22.8</coordinates></LinearRing></innerBoundaryIs></Polygon>';
const cases=[
 {name:'shared colors and opacity',styles:'<Style id="s"><IconStyle><color>7f332211</color><scale>1.5</scale></IconStyle><LabelStyle><color>80332211</color><scale>2</scale></LabelStyle></Style>',ref:'#s',geometry:point},
 {name:'inline overrides shared style',styles:'<Style id="s"><LineStyle><color>ff00ff00</color><width>5</width></LineStyle></Style>',ref:'#s',inline:'<Style><LineStyle><width>2</width></LineStyle></Style>',geometry:'<LineString><coordinates>-43,-22 -42,-21</coordinates></LineString>'},
 {name:'zero width suppresses polygon outline',inline:'<Style><LineStyle><width>0</width></LineStyle><PolyStyle><fill>0</fill></PolyStyle></Style>',geometry:polygon},
 {name:'highlight-only StyleMap',styles:'<Style id="s"><IconStyle><color>ff00ff00</color></IconStyle></Style><StyleMap id="m"><Pair><key>highlight</key><styleUrl>#s</styleUrl></Pair></StyleMap>',ref:'#m',geometry:point},
 {name:'numeric style limits',inline:'<Style><LineStyle><width>200</width></LineStyle><IconStyle><scale>15</scale></IconStyle><LabelStyle><scale>-2</scale></LabelStyle></Style>',geometry:'<MultiGeometry>'+point+polygon+'</MultiGeometry>'},
 {name:'multipart geometry with hole',geometry:'<MultiGeometry>'+point+'<LineString><coordinates>-43,-22 -42,-21</coordinates></LineString>'+polygon+polygon+'</MultiGeometry>'}
].map((c,i)=>({...c,id:(i+1).toString(16).padStart(32,'0'),kml:`<kml xmlns="http://www.opengis.net/kml/2.2"><Document>${c.styles||''}<Placemark><name>Fictitious ${i}</name><ExtendedData><Data name="atl_id"><value>${(i+1).toString(16).padStart(32,'0')}</value></Data></ExtendedData>${c.ref?'<styleUrl>'+c.ref+'</styleUrl>':''}${c.inline||''}${c.geometry}</Placemark></Document></kml>`}));
const py=spawnSync(process.env.ATLANTICADOR_PYTHON||'python',['-c',`import sys,json,io,zipfile
from map_templates import templates
out=[]
for c in json.load(sys.stdin):
 b=io.BytesIO()
 with zipfile.ZipFile(b,'w') as z:z.writestr('doc.kml',c['kml'])
 out.append(templates(b.getvalue())[0][c['id']])
print(json.dumps(out))`],{input:JSON.stringify(cases),encoding:'utf8',windowsHide:true});
assert.equal(py.status,0,py.stderr);const expected=JSON.parse(py.stdout),root=resolve('frontend');
const server=createServer(async(req,res)=>{try{const file=resolve(root,'.'+new URL(req.url,'http://localhost').pathname),rel=relative(root,file);if(rel.startsWith('..')||isAbsolute(rel))throw Error();res.setHeader('Content-Type','text/javascript');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage();const url=`http://127.0.0.1:${server.address().port}`;
 await page.goto(url+'/src/kml.mjs');
 const actual=await page.evaluate(async cases=>{const {parseKML}=await import('/src/kml.mjs');return cases.map(c=>parseKML(c.kml,c.name));},cases);
 const fields=['color','opacity','fill','fillOpacity','width','outline','fillEnabled','rotation','labelColor','labelOpacity','labelScale'];
 const report=[];
 for(let i=0;i<cases.length;i++){
  const scene=actual[i],template=expected[i];assert.equal(scene.features.length,template.parts.length,cases[i].name);
  for(const part of template.parts){const node=scene.nodes.find(n=>n.type===part.kind);assert(node);for(const f of fields)assert.deepEqual(part.style[f],node.style[f],`${cases[i].name}: ${f}`);if(part.kind==='point')assert.equal(part.style.screenSize,node.style.screenSize);}
  const canonical=g=>JSON.stringify(g),a=scene.features.map(f=>canonical(f.rings?f.rings.map(r=>r.map(v=>v.coord)):[f.vertices.map(v=>v.coord)])).sort(),e=template.parts.map(p=>canonical(p.geometry)).sort();assert.deepEqual(a,e,cases[i].name+' geometry');report.push({name:cases[i].name,passed:true});console.log('PASS',cases[i].name);
 }
 mkdirSync('output/integration',{recursive:true});writeFileSync('output/integration/fidelity.json',JSON.stringify({checks:report.length,allPassed:true,report},null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
