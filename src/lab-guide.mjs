import { FLAVORS, GUESTS, REGIONS } from './data.mjs';
import { clamp, flavor, SEQUENCES } from './model.mjs';

export const LAB_PRESETS={
  wok:{label:'猛火川香',region:'川菜',main:'chicken',side:'greens',season:'chili',method:'爆',sequence:'bloom',course:1,salt:5,sweet:4,acid:5,oil:7},
  steam:{label:'清鲜粤蒸',region:'粤菜',main:'fish',side:'greens',season:'ginger',method:'蒸',sequence:'glaze',course:2,salt:3,sweet:3,acid:1,oil:2},
  glaze:{label:'酸甜酥熘',region:'鲁菜',main:'fish',side:'tofu',season:'vinegar',method:'熘',sequence:'edge',course:1,salt:4,sweet:8,acid:7,oil:4},
  simmer:{label:'山珍慢煨',region:'淮扬菜',main:'pork',side:'mushroom',season:'broth',method:'煨',sequence:'glaze',course:2,salt:2,sweet:4,acid:2,oil:2},
};
export function applyLabPreset(draft,key) {
  if (!Object.hasOwn(LAB_PRESETS,key)) return draft;
  const {label,...recipe}=LAB_PRESETS[key];
  return {...draft,...recipe};
}

export function previewLab(draft,day,guest) {
  const tier=value=>clamp(Math.round(value/20)*20);
  const profile=flavor(draft,{day}).map(tier);
  const target=REGIONS[draft.region].target.map(tier);
  return {profile,target,guest:GUESTS[guest].target.map(tier),hint:SEQUENCES[draft.sequence]?.hint??'选一道下料工艺，动手起锅后才揭晓成色。'};
}

export function tastingNote(recipe,sample,guest) {
  if (sample.fault==='生腥') return '料心还没熟透。等火候进入金区，再把锅离火。';
  if (sample.fault==='焦苦') return '舌尖尽是焦味。看见水滚就收火，见烟要抢锅。';
  if (sample.fire<83) return '香气没坐稳。再靠近金区中间起锅，便有整口的余味。';
  const target=GUESTS[guest].target;
  if (recipe.sequence==='bloom'&&sample.profile[2]+14<target[2]) return '酸味全炒挥发了，下回留到起锅前淋锅边醋！';
  const axis=sample.profile.reduce((best,n,i,values)=>Math.abs(n-target[i])>Math.abs(values[best]-target[best])?i:best,0);
  return Math.abs(sample.profile[axis]-target[axis])<16?'七味各有去处。这盘能端上席了。':
    '这位试味客觉得「'+FLAVORS[axis]+'」'+(sample.profile[axis]>target[axis]?'抢了别味。':'还没跟上其他味。');
}
