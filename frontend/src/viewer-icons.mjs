// Filled direction arrows follow the user's references; other controls use consistent bold strokes.
const arrow='<path d="M10 3 1 12 10 21V15H23V9H10Z"/>';
const rotate='<path d="M14 1 23 9 14 17V12C8 14 5 18 4 23H0C0 14 5 8 14 5Z"/>';
const shapes={left:arrow,right:`<g transform="rotate(180 12 12)">${arrow}</g>`,up:`<g transform="rotate(90 12 12)">${arrow}</g>`,down:`<g transform="rotate(-90 12 12)">${arrow}</g>`,
 'rotate-right':rotate,'rotate-left':`<g transform="translate(24 0) scale(-1 1)">${rotate}</g>`,
 settings:'<path d="M19.11,9.05L19.50,10.27L21.16,10.39L21.16,13.61L19.50,13.73L19.11,14.95L18.53,16.08L19.62,17.33L17.33,19.62L16.08,18.53L14.95,19.11L13.73,19.50L13.61,21.16L10.39,21.16L10.27,19.50L9.05,19.11L7.92,18.53L6.67,19.62L4.38,17.33L5.47,16.08L4.89,14.95L4.50,13.73L2.84,13.61L2.84,10.39L4.50,10.27L4.89,9.05L5.47,7.92L4.38,6.67L6.67,4.38L7.92,5.47L9.05,4.89L10.27,4.50L10.39,2.84L13.61,2.84L13.73,4.50L14.95,4.89L16.08,5.47L17.33,4.38L19.62,6.67L18.53,7.92Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" stroke-width="1.8"/>',
 layers:'<path d="m12 2 11 6-11 6L1 8Zm-10 9 10 5 10-5 1 2-11 6-11-6Zm0 5 10 5 10-5 1 2-11 6-11-6Z"/>',
 import:'<path d="M2 2h6l3 3v8H2Z M8 2v3h3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M4 16c0 4 4 5 8 3m-3-2 3 2-2 3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 10h5l3 3v9h-8Z" fill="currentColor"/>',
 plus:'<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7Z"/>',minus:'<path d="M3 10h18v4H3Z"/>',
 close:'<path d="m5 3 7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7Z"/>',
 fit:'<path d="M2 2h8v3H5v5H2Zm12 0h8v8h-3V5h-5ZM2 14h3v5h5v3H2Zm17 0h3v8h-8v-3h5Z"/>',
 cursor:'<path d="M4 1v20l5-6 4 8 4-2-4-8h8Z"/>',
 point:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="3"/>',
 line:'<path d="m2 19 17-17 3 3L5 22Z"/>',area:'<path d="m12 2 10 6v10l-10 6L2 18V8Z" fill="none" stroke="currentColor" stroke-width="2.5"/>',
 hand:'<path d="M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7s-6-2-8-5l-3-4c-1-2 1-4 3-2l2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'};
export const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${shapes[name]||shapes.point}</svg>`;
