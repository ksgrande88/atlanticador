// Read only the pages the user has requested; refresh keeps the visible range.
export async function recordPages(request,path,pages=1){
 const rows=[];let offset=0,next=null;
 for(let page=0;page<pages;page++){
  const result=await request(`${path}?limit=100&offset=${offset}`);
  rows.push(...result[path]);next=result.next_offset;
  if(next==null)break;offset=next;
 }
 return {rows,more:next!=null};
}
