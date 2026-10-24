// All names, coordinates, geometry and states here are fictitious.
// No source files or positions from AZUVER are included.
const point = (lon, lat) => ({ type: 'Point', coordinates: [lon, lat] });
const polygon = coordinates => ({ type: 'Polygon', coordinates: [coordinates] });
const line = coordinates => ({ type: 'LineString', coordinates });
const item = (id, name, party, folders, geometry, extra = {}) => ({
  id, name, party, folders, geometry, status: 'published', kind: 'position',
  nature: 'Infantaria', echelon: 'II', description: 'Elemento fictício de demonstração.', ...extra,
});

export const DEMO_FEATURES = [
  item('az-aurora', 'Grupo Aurora', 'azul', ['Movimento e Manobra', 'Elementos terrestres'], point(-43.32, -22.62)),
  item('az-horizonte', 'Grupo Horizonte', 'azul', ['Movimento e Manobra', 'Elementos terrestres'], point(-43.18, -22.76)),
  item('az-log', 'Apoio Atlântico', 'azul', ['Logística', 'Apoio'], point(-43.5, -22.79), { nature: 'Logística', echelon: 'I' }),
  item('az-area', 'Área de demonstração A', 'azul', ['Movimento e Manobra', 'Áreas'], polygon([[-43.49,-22.51],[-43.16,-22.48],[-43.10,-22.66],[-43.39,-22.71],[-43.49,-22.51]]), { nature: 'Área', echelon: '' }),
  item('az-route', 'Itinerário de demonstração A', 'azul', ['Logística', 'Itinerários'], line([[-43.5,-22.79],[-43.4,-22.72],[-43.32,-22.62]]), { nature: 'Itinerário', echelon: '' }),
  item('vm-boreal', 'Grupo Boreal', 'vermelho', ['Movimento e Manobra', 'Elementos terrestres'], point(-42.79, -22.52)),
  item('vm-oriente', 'Grupo Oriente', 'vermelho', ['Movimento e Manobra', 'Elementos terrestres'], point(-42.67, -22.71)),
  item('vm-log', 'Apoio Meridiano', 'vermelho', ['Logística', 'Apoio'], point(-42.53, -22.57), { nature: 'Logística', echelon: 'I' }),
  item('vm-area', 'Área de demonstração V', 'vermelho', ['Movimento e Manobra', 'Áreas'], polygon([[-42.96,-22.42],[-42.63,-22.39],[-42.58,-22.61],[-42.91,-22.65],[-42.96,-22.42]]), { nature: 'Área', echelon: '' }),
  item('az-est-boreal', 'Estimativa Boreal', 'vermelho', ['Inteligência', 'Elementos estimados'], point(-42.94, -22.66), { kind: 'estimate', author: 'azul', description: 'Interpretação fictícia produzida pelo Azul; não é a posição própria do Vermelho.' }),
  item('vm-est-aurora', 'Estimativa Aurora', 'azul', ['Inteligência', 'Elementos estimados'], point(-43.14, -22.50), { kind: 'estimate', author: 'vermelho', description: 'Interpretação fictícia produzida pelo Vermelho; não é a posição própria do Azul.' }),
  item('vm-est-area', 'Área estimada pelo Vermelho', 'azul', ['Inteligência', 'Áreas estimadas'], polygon([[-43.27,-22.38],[-43.04,-22.37],[-43.01,-22.52],[-43.22,-22.57],[-43.27,-22.38]]), { kind: 'estimate', author: 'vermelho', nature: 'Área', echelon: '' }),
  item('dx-area', 'Área da direção', 'direx', ['Coordenação', 'Camadas protegidas'], polygon([[-43.13,-22.85],[-42.91,-22.85],[-42.91,-22.98],[-43.13,-22.98],[-43.13,-22.85]]), { kind: 'intervention', audiences: ['azul','vermelho'], nature: 'Área', echelon: '', description: 'Exemplo visual de camada da DIREx destinada aos partidos. Edição ainda não implementada.' }),
];
