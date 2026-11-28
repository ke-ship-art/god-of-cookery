const produceTiles={
  fish:[0,0],mushroom:[627,0],chicken:[0,627],greens:[627,627],tofu:[780,845,390],
  spring:[0,0],summer:[627,0],autumn:[0,627],winter:[627,627],
};

const basin='<path d="M12 39c2 24 15 34 48 36 33-2 46-12 48-36" fill="#b7dbdc" stroke="#233f4e" stroke-width="2"/>'+
  '<path d="M16 52c21 20 67 23 88 0M25 63q36 18 70 0" fill="none" stroke="#426f87" stroke-width="2"/>'+
  '<ellipse cx="60" cy="40" rx="48" ry="16" fill="#dcecf0" stroke="#467b97" stroke-width="2"/>'+
  '<ellipse cx="60" cy="40" rx="43" ry="12" fill="#5f879c"/><path d="m23 42 9-7 15 2-2 8-14 1zm46 0 8-7 17 2 3 7-15 4z" fill="#cae4e6" stroke="#8dbac7"/>'+
  '<path d="M42 42q20-15 41-3l13-5-3 12-13-4q-17 9-32 4l-6-4" fill="#d76950" stroke="#6d3936"/><circle cx="48" cy="42" r="1.6" fill="#2c2b30"/>'+
  '<path d="M39 62q6-7 13-2-2 5 5 7m8 0q7-2 6-8 7-2 12 3" fill="none" stroke="#456d8d" stroke-width="1.5"/>';

const basket='<path d="M19 45q3-33 41-34 37 1 42 34" fill="none" stroke="#a16c38" stroke-width="7"/>'+
  '<path d="M20 42q9-32 40-30 31 0 41 30" fill="none" stroke="#d9ad65" stroke-width="2" stroke-dasharray="2 3"/>'+
  '<ellipse cx="60" cy="46" rx="47" ry="14" fill="#644327" stroke="#edbe76" stroke-width="3"/>'+
  '<path d="m42 46 3-17h9l3 16m14 3 1-13 8-1 4 14m-22-2 1-22 9 2-3 20" fill="#e2c7a6" stroke="#986544"/>'+
  '<path d="M33 30q15-22 29-2-6 9-29 2m19-6q11-22 25 0-9 5-25 0m11 12q13-15 27 0-13 6-27 0" fill="#ae703e" stroke="#71422a"/>'+
  '<path d="M13 46q47 21 94 0L99 64q-39 25-78 0z" fill="#ad753c" stroke="#f2c889" stroke-width="2"/>'+
  '<path d="M18 54q44 22 84 0M21 62q37 19 77 0m-66-7 5 15m7-12 3 16m8-14 1 16m11-16-1 16m11-18-3 15m14-18-5 15" fill="none" stroke="#e8ad60" stroke-width="1.3"/>';

const jar='<ellipse cx="61" cy="72" rx="40" ry="6" fill="#291512" opacity=".64"/>'+
  '<path d="M43 26h34l5 10q17 7 18 19-1 20-39 20-38 0-39-20 2-12 17-19z" fill="#623c30" stroke="#cf8b5e" stroke-width="2"/>'+
  '<path d="M30 55q2-13 17-16-10 20 8 35-27-4-25-19" fill="#a9744d" opacity=".65"/>'+
  '<path d="m40 20 40 0 4 14-9 4-6-4-12 5-5-5-14 2z" fill="#a74436" stroke="#dfa36c" stroke-width="2"/>'+
  '<path d="M39 32q20 8 41 0m-21 3q-20 12-12 17t14-17m2 0q15 8 15 15m-13-12-5 12" fill="none" stroke="#f37954" stroke-width="2"/>'+
  '<path d="m60 44 14 11-13 12-14-12z" fill="#e6b87c" stroke="#3d291e"/><path d="M55 51h10m-10 4h10m-8 3 2 4m5-4-2 4" stroke="#7a3a2b"/>';

const stallProps={fish:basin,mushroom:basket,chicken:jar,spring:basket,summer:basin,autumn:basin,winter:jar,greens:basket,tofu:basket};
const pork='<svg class="stall-produce pork-produce" viewBox="0 0 260 136" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
  '<path d="M28 42q12-22 55-24l141 13 14 60q-11 20-44 24L44 107z" fill="#ad7646" stroke="#d4a36c" stroke-width="3"/>'+
  '<path d="m40 77 136-31 47 25-139 31z" fill="#8e402f" stroke="#e4ae8c" stroke-width="4"/>'+
  '<path d="m41 66 136-31 46 24-139 32z" fill="#e6bba0" stroke="#f4ddbf" stroke-width="3"/>'+
  '<path d="m42 55 136-31 46 24-140 32z" fill="#bc6b55" stroke="#e7b09a" stroke-width="3"/>'+
  '<path d="m62 65 137-31m-118 42 135-31m-151 33 22 16" stroke="#f2c6a6" fill="none" stroke-width="3"/></svg>';

const openBasket='<svg class="basket-reveal" viewBox="0 0 80 45" aria-hidden="true"><path d="M7 32q33 21 66 0l-7 7q-26 13-52 0z" fill="#9d603c" stroke="#f0c17f"/><path d="M4 24 57 4l17 10-52 20z" fill="#c38b50" stroke="#ffdfaf"/><path d="m10 23 12 7m0-13 13 8m1-13 13 8m0-13 13 8M14 25 62 7M19 29l49-18" fill="none" stroke="#795335" stroke-width="1.1"/></svg>';

export function stallScenery(key,good,inspected=false) {
  const tile=good.term??(produceTiles[key]?key:good.image);
  const [x,y,size=627]=produceTiles[tile];
  const atlas=good.term?'harvest':'ingredients';
  const produce=key==='pork'?pork:'<svg class="stall-produce" viewBox="'+[x,y,size,size].join(' ')+'" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
    '<image href="./assets/'+atlas+'.webp" width="1254" height="1254"/></svg>';
  return produce+'<svg class="stall-prop" viewBox="0 0 120 80" aria-hidden="true">'+(stallProps[tile]??basket)+'</svg>'+(inspected?openBasket:'')+
    (stallProps[tile]===basin?'<span class="stall-mist" aria-hidden="true"><i></i><i></i><i></i></span>':'');
}

export function wokScenery(index,active) {
  const steel='wok-steel-'+index, oil='wok-oil-'+index, clip='wok-contents-'+index;
  return '<svg class="wok-sculpture" viewBox="0 0 280 112" aria-hidden="true"><defs>'+
    '<linearGradient id="'+steel+'" x2="0" y2="1"><stop stop-color="#ad8970"/><stop offset=".21" stop-color="#514745"/>'+
    '<stop offset=".64" stop-color="#201e23"/><stop offset="1" stop-color="#4b2c24"/></linearGradient>'+
    '<radialGradient id="'+oil+'" cx=".46" cy=".65" r=".6"><stop stop-color="#ffe28a"/><stop offset=".39" stop-color="#df8233"/>'+
    '<stop offset=".78" stop-color="#96372a"/><stop offset="1" stop-color="#452820"/></radialGradient>'+
    '<clipPath id="'+clip+'"><ellipse cx="141" cy="46" rx="91" ry="22"/></clipPath></defs>'+
    '<path d="M53 47 22 40 9 44l11 9 34 2m173-7 29-9 17 5-15 9-30 4" fill="#4d3a33" stroke="#c19274" stroke-width="3"/>'+
    '<path d="M43 46c12 31 44 50 98 52s83-18 98-52" fill="url(#'+steel+')" stroke="#302224" stroke-width="3"/>'+
    '<path d="M75 71q64 40 133 1m-111 16 32 7" fill="none" stroke="#dc9264" stroke-width="2" opacity=".55"/>'+
    '<ellipse cx="141" cy="46" rx="98" ry="27" fill="#28242a" stroke="#b08b73" stroke-width="3"/>'+
    (active?'<g clip-path="url(#'+clip+')"><ellipse cx="141" cy="49" rx="94" ry="25" fill="url(#'+oil+')"/>'+
      '<g class="wok-broth"><path d="M26 49q45 25 87 0t85 1 64-3M31 59q42 14 85-4t85 4 68-5" stroke="#ffdb77" stroke-width="2.8" fill="none"/>'+
      '<path d="M70 45q36-19 64-7m3 17q43 15 75-4" stroke="#ffe9a4" stroke-width="1.6" fill="none" opacity=".75"/></g>'+
      '<g class="wok-morsels" stroke="#5b321c" stroke-width="1.4"><path d="m86 43 9-8 12 4 3 8-13 6zm36 8 12-6 9 5-2 9-14 3zm55-14 12-2 8 7-5 7-15-2z" fill="#f4ab5b"/>'+
      '<path d="M64 48q10-15 21-10l-8 6zm82-10q14-14 25-4l-17 7zm47 17q13-14 28-9l-15 9z" fill="#a4c96e"/>'+
      '<path d="M107 33q14 3 17 11-12-2-21-9zm49 18q14 0 18 8-14-1-22-5z" fill="#f2684d"/></g></g>':
      '<ellipse cx="141" cy="47" rx="90" ry="21" fill="#272326"/><path d="M67 44q71-29 147-3" fill="none" stroke="#725b51" stroke-width="2"/>')+
    '<path d="M45 51q89 49 193-1" fill="none" stroke="#e1b391" stroke-width="2.3"/></svg>';
}

export const hearthArt='<svg class="hearth-art" viewBox="0 0 300 90" aria-hidden="true">'+
  '<path d="m24 59 33-26 183-1 36 27-12 22H39z" fill="#4b3431" stroke="#b77d5e" stroke-width="2"/>'+
  '<path d="m24 59 58 8h136l58-8-12 22H39z" fill="#2c2224" stroke="#795044" stroke-width="2"/>'+
  '<path d="M44 64v15m29-12v14m38-14v14m38-14v14m37-14v14m38-16v16m30-20v18" stroke="#684837"/>'+
  '<ellipse cx="150" cy="46" rx="73" ry="16" fill="#251d1c" stroke="#b17d61" stroke-width="3"/>'+
  '<g class="hearth-coals" stroke="#f4a05a" stroke-width=".9"><path d="m90 49 19-8 20 5-9 7zm31 1 16-13 20 3 2 11zm38 3 4-13 22 2 6 9zm31 0 8-12 20 7-9 6z" fill="#ae4933"/>'+
  '<path d="m114 48 5-3 8 3m15-2 6 8 7-2m22-6 7 2m14 1 8-3" fill="none" stroke="#ffcb67"/></g></svg>';
