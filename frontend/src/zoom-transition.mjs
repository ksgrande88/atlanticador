// Translate and scale the existing scene on Leaflet's zoom timeline.
// Symbol sizes are restored by one final render, rather than rebuilding each frame.
export function zoomTransform(center, size, scale) {
  return {x:size.x/2-center.x*scale,y:size.y/2-center.y*scale,scale};
}
export function installZoomTransition(map, layers, {beforeZoom,afterZoom}) {
  let active=false;
  for(const layer of layers)layer.classList.add('leaflet-zoom-animated');
  function begin(event) {
    // Leaflet still holds the old center/zoom when it emits zoomanim.
    if(!active)beforeZoom();
    const scale=map.getZoomScale(event.zoom);
    const target=zoomTransform(map.latLngToContainerPoint(event.center),map.getSize(),scale);
    for(const layer of layers) {
      if(!active){
        layer.classList.remove('is-zoom-animating');
        layer.style.transform='none';
      }
    }
    // Establish the current frame before enabling Leaflet's 250 ms easing.
    if(!active)layers[0].getBoundingClientRect();
    active=true;
    for(const layer of layers){
      layer.classList.add('is-zoom-animating');
      layer.style.transform=`translate(${target.x}px, ${target.y}px) scale(${target.scale})`;
    }
  }
  function finish() {
    if(!active)return;
    active=false;
    for(const layer of layers){
      layer.classList.remove('is-zoom-animating');
      layer.style.transform='none';
    }
    // Reset the transform and redraw at the final projection in the same frame.
    afterZoom();
  }
  map.on('zoomanim',begin);
  map.on('zoomend',finish);
  map.on('unload',()=>{map.off('zoomanim',begin);map.off('zoomend',finish);});
  return {get active(){return active;}};
}
