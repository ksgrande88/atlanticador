import { escapeMarkup, presentation } from './model.mjs';

// Simplified symbols for visual validation; not a certified military catalogue.
export function symbolSVG(feature, observer, override = {}) {
  const style = { ...presentation(feature, observer), ...override };
  const patternId = `estimate-${feature.id.replace(/[^a-zA-Z0-9_-]/g, '-')}-${observer}`;
  const shape = style.shape === 'rectangle' ? 'M12 20H60V50H12Z' : 'M36 12L66 35L36 58L6 35Z';
  const fill = style.estimated ? `url(#${patternId})` : style.fill;
  const detail = feature.nature === 'Logística' ? '<circle cx="36" cy="35" r="8"/>' : '<path d="M24 26L48 44M48 26L24 44"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="70" viewBox="0 0 72 70" aria-hidden="true"><defs><pattern id="${patternId}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#f2f2f0"/><path d="M-1 1L6 8M5-1L8 2" stroke="${style.color}" stroke-opacity=".62" stroke-width="1.5"/></pattern></defs><path d="${shape}" fill="${fill}" stroke="${style.color}" stroke-width="2.5"/><g fill="none" stroke="${style.color}" stroke-width="2">${detail}</g><text x="36" y="10" text-anchor="middle" fill="#152435" font-family="system-ui" font-size="11" font-weight="700" stroke="#fff" stroke-width="3" paint-order="stroke">${escapeMarkup(feature.echelon || '')}</text></svg>`;
}
