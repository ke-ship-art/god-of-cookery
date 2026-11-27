export const houseTier = state => state.crownedDay?'imperial':state.expanded?'grand':state.gold?'gold':'humble';

const plaqueCore='<path d="M7 4h82l5 6v17l-5 5H7l-5-5V10z" fill="#754033" stroke="#e5ba79" stroke-width="2"/>'+
  '<path d="M11 8h74l4 4v13l-4 3H11l-4-3V12z" fill="#47271f" stroke="#b47a43"/>'+
  '<path d="m3 18 5-4 5 4-5 4zm80 0 5-4 5 4-5 4z" fill="#dfb96e"/>';
const cloud='<path d="M1 13q7 0 10-6 4-6 10-1 4 4-1 7-5 3-6-2m7 2h7m-21 4h13M25 3q7-4 10 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>';
const lamp=(x,y)=>'<g transform="translate('+x+' '+y+')"><path d="M16 0v8m0 33v9m-4-5v8m8-8v8" stroke="#e2b769" stroke-width="1.5"/>'+
  '<path d="M6 10q10-7 20 0 14 15 1 27-11 7-22 0-13-12 1-27z" fill="#a84134" stroke="#dfa261" stroke-width="1.5"/>'+
  '<path d="M12 10q-11 12-3 25m11-25q11 12 3 25m-7-24v25" stroke="#e47d54" fill="none"/>'+
  '<path d="M7 9h18M7 38h18" stroke="#fac784" stroke-width="2.3"/></g>';
const dragon='<path d="M109 25q20-19 42-11 17 9 28 2 6-4 1-10m-40 16q15-1 11 9-5 9-17 0-9-8-21 2m57-15 7 5 5-4 5 4 6-3" fill="none" stroke="#e7b963" stroke-width="2" stroke-linecap="round"/>'+
  '<path d="m177 8 5-4 7 4 2-6 4 8 7 2 6-3 3 5-5 4-7 1-5 5-4-5-8 2 1-7z" fill="#c58b47" stroke="#f3cd7d"/>'+
  '<path d="M202 14q11-7 18-2m-17 6q9 0 15 6" fill="none" stroke="#ffda91" stroke-linecap="round"/>';

function plaque(label) {
  return plaqueCore+'<text x="48" y="23" text-anchor="middle" font-size="12" fill="#ffe4a5">'+label+'</text>';
}
export function houseBrand(state) {
  const tier=houseTier(state);
  if (tier==='humble') return '';
  if (tier==='imperial') return '<svg class="house-brand house-imperial-seal" viewBox="0 0 96 36" role="img" aria-label="御赐一品名楼">'+
    '<path d="M9 3h78l7 7v16l-7 7H9l-7-7V10z" fill="#942f28" stroke="#efbf74" stroke-width="2"/>'+
    '<path d="M12 7h72l5 5v12l-5 5H12l-5-5V12z" fill="#722a25" stroke="#e5a65c"/>'+
    '<text x="48" y="23" text-anchor="middle" font-size="14" fill="#ffe6a3">一品名楼</text></svg>';
  const label=state.gold?'金字招牌':'望江名楼';
  return '<svg class="house-brand house-plaque" viewBox="0 0 96 36" role="img" aria-label="'+label+'">'+plaque(label)+'</svg>';
}
export function houseCorners(state) {
  return ['grand','imperial'].includes(houseTier(state))?
    '<svg class="house-cloud-corner" viewBox="0 0 36 20" aria-hidden="true">'+cloud+'</svg>':'';
}
export function houseBanner(state) {
  const tier=houseTier(state);
  if (tier==='humble') return '';
  const carving='<path class="house-eaves" d="M0 7h227m-220 4h213M6 14h208M13 15q-4 12 12 17m183-17q4 12-12 17" fill="none" stroke="#b98257" stroke-width="2"/>';
  const ornaments=tier==='gold'?'<g transform="translate(65 14)">'+plaque('金字招牌')+'</g>':
    '<g class="house-lantern">'+lamp(18,8)+lamp(50,11)+'</g><g class="house-lantern">'+lamp(143,11)+lamp(175,8)+'</g>'+
    (tier==='imperial'?'<g class="house-dragon">'+dragon+'</g><g transform="translate(72 29) scale(.86)">'+plaque('一品名楼')+'</g>':
      '<g transform="translate(77 21) scale(.78)">'+plaque('望江名楼')+'</g>');
  return '<svg class="house-banner house-banner-'+tier+'" viewBox="0 0 227 63" aria-hidden="true">'+carving+ornaments+'</svg>';
}
export function houseRailArt(state) {
  return ['grand','imperial'].includes(houseTier(state))?
    '<svg class="house-rail-carving" viewBox="0 0 36 20" aria-hidden="true">'+cloud+'</svg>':'';
}

export const hallFurnishing='<div class="hall-furnishing" aria-hidden="true">'+
  '<svg viewBox="0 0 240 62" preserveAspectRatio="none" class="hall-carving"><path d="M0 2h240v15H0zM0 16h8v45H0zm232 0h8v45h-8z" fill="#823b32" stroke="#c38758" stroke-width="2"/>'+
  '<path d="M8 7h41v6H20v16H8m224-22h-41v6h29v16h12m-84-17-6-6h-44l-6 6m14 0h28" fill="none" stroke="#e6ad70" stroke-width="1.3"/>'+
  '<path d="M24 22q9-1 13-7 5 10 15 6m164 1q-9-1-13-7-5 10-15 6" fill="none" stroke="#c88a5d"/></svg>'+
  '<svg class="hall-lantern" viewBox="0 0 34 55">'+lamp(1,0)+'</svg><svg class="hall-lantern" viewBox="0 0 34 55">'+lamp(1,0)+'</svg></div>';
