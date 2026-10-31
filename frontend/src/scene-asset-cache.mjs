// Scene edits own their metadata; decoded image assets remain immutable and shared.
export function cloneSceneNodes(nodes){
 const copy=structuredClone(nodes);
 for(let i=0;i<nodes.length;i++)if(nodes[i].style?.image)copy[i].style.image=nodes[i].style.image;
 return copy;
}
