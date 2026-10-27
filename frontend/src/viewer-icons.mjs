// Filled direction arrows follow the user's references; other controls use consistent bold strokes.
const arrow='<path d="M10 3 1 12 10 21V15H23V9H10Z"/>';
const rotate='<path d="M14 1 23 9 14 17V12C8 14 5 18 4 23H0C0 14 5 8 14 5Z"/>';
const shapes={left:arrow,right:`<g transform="rotate(180 12 12)">${arrow}</g>`,up:`<g transform="rotate(90 12 12)">${arrow}</g>`,down:`<g transform="rotate(-90 12 12)">${arrow}</g>`,
 'rotate-right':rotate,'rotate-left':`<g transform="translate(24 0) scale(-1 1)">${rotate}</g>`,
 settings:'<path d="m9 1-1 4-3 1-3-1-2 4 3 3-1 3-2 2 3 4 4-1 3 2 1 2h4l1-4 3-1 3 1 2-4-3-3 1-3 2-2-3-4-4 1-3-2-1-2Zm3 7a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z" fill-rule="evenodd"/>',
 layers:'<path d="m12 2 11 6-11 6L1 8Zm-10 9 10 5 10-5 1 2-11 6-11-6Zm0 5 10 5 10-5 1 2-11 6-11-6Z"/>',
 plus:'<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7Z"/>',minus:'<path d="M3 10h18v4H3Z"/>',
 close:'<path d="m5 3 7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7Z"/>',
 fit:'<path d="M2 2h8v3H5v5H2Zm12 0h8v8h-3V5h-5ZM2 14h3v5h5v3H2Zm17 0h3v8h-8v-3h5Z"/>',
 cursor:'<path d="M4 1v20l5-6 4 8 4-2-4-8h8Z"/>',
 point:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="3"/>',
 line:'<path d="m2 19 17-17 3 3L5 22Z"/>',area:'<path d="m12 2 10 6v10l-10 6L2 18V8Z" fill="none" stroke="currentColor" stroke-width="2.5"/>',
 hand:'<path d="M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7s-6-2-8-5l-3-4c-1-2 1-4 3-2l2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'};
export const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${shapes[name]||shapes.point}</svg>`;
