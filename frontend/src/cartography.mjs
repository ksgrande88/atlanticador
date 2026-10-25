// WGS84 / UTM transverse Mercator, metres. Zone/hemisphere are always explicit.
const R=6378137,E=.00669437999014,K=.9996,rad=Math.PI/180,EP=E/(1-E);
export const utmZone=lon=>Math.max(1,Math.min(60,Math.floor((lon+180)/6)+1));
export function toUTM([lon,lat],zone=utmZone(lon)){
 if(lat< -80||lat>84)throw Error('UTM disponível entre 80°S e 84°N.');const p=lat*rad,l=(lon-(zone*6-183))*rad,s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),N=R/Math.sqrt(1-E*s*s),T=t*t,C=EP*c*c,A=c*l;
 const M=R*((1-E/4-3*E**2/64-5*E**3/256)*p-(3*E/8+3*E**2/32+45*E**3/1024)*Math.sin(2*p)+(15*E**2/256+45*E**3/1024)*Math.sin(4*p)-35*E**3/3072*Math.sin(6*p));
 return {zone,south:lat<0,easting:500000+K*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*EP)*A**5/120),northing:K*(M+N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*EP)*A**6/720))+(lat<0?10000000:0)};
}
export function fromUTM(easting,northing,zone,south){
 const x=easting-500000,y=northing-(south?10000000:0),mu=(y/K)/(R*(1-E/4-3*E**2/64-5*E**3/256)),e1=(1-Math.sqrt(1-E))/(1+Math.sqrt(1-E));
 const p=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+151*e1**3/96*Math.sin(6*mu)+1097*e1**4/512*Math.sin(8*mu),s=Math.sin(p),c=Math.cos(p),t=Math.tan(p),N=R/Math.sqrt(1-E*s*s),rr=R*(1-E)/(1-E*s*s)**1.5,T=t*t,C=EP*c*c,D=x/(N*K);
 const lat=p-N*t/rr*(D*D/2-(5+3*T+10*C-4*C*C-9*EP)*D**4/24+(61+90*T+298*C+45*T*T-252*EP-3*C*C)*D**6/720);
 const lon=(D-(1+2*T+C)*D**3/6+(5-2*C+28*T-3*C*C+8*EP+24*T*T)*D**5/120)/c;
 return [zone*6-183+lon/rad,lat/rad];
}
export function gridLines(map,type){
 const size=map.getSize(),corners=[[0,0],[size.x,0],[0,size.y],[size.x,size.y]].map(p=>{const c=map.containerPointToLatLng(p);return[c.lng,c.lat];}),lines=[];
 const nice=value=>10**Math.floor(Math.log10(value))*([1,2,5,10].find(n=>n>=value/10**Math.floor(Math.log10(value)))||10);
 if(type==='latlon'){
 const xs=corners.map(c=>c[0]),ys=corners.map(c=>c[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),step=nice(Math.max(maxX-minX,maxY-minY)/6);
 for(let x=Math.ceil(minX/step)*step;x<=maxX;x+=step)lines.push({label:`${x.toFixed(3)}°`,coords:[[x,minY],[x,maxY]]});
 for(let y=Math.ceil(minY/step)*step;y<=maxY;y+=step)lines.push({label:`${y.toFixed(3)}°`,coords:[[minX,y],[maxX,y]]});
 }else if(type==='utm'){
 const center=map.getCenter(),zone=utmZone(center.lng),south=center.lat<0,projected=corners.map(c=>toUTM(c,zone));
 if(corners.some(c=>utmZone(c[0])!==zone||(c[1]<0)!==south))throw Error('Aproxime o mapa para uma única zona e hemisfério UTM.');
 const xs=projected.map(c=>c.easting),ys=projected.map(c=>c.northing),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),step=nice(Math.max(maxX-minX,maxY-minY)/6);
 for(let x=Math.ceil(minX/step)*step;x<=maxX;x+=step)lines.push({label:`${Math.round(x)} E`,coords:Array.from({length:17},(_,i)=>fromUTM(x,minY+(maxY-minY)*i/16,zone,south))});
 for(let y=Math.ceil(minY/step)*step;y<=maxY;y+=step)lines.push({label:`${Math.round(y)} N`,coords:Array.from({length:17},(_,i)=>fromUTM(minX+(maxX-minX)*i/16,y,zone,south))});
 lines.zone=`UTM ${zone}${south?'S':'N'} · WGS84`;
 }return lines;
}
