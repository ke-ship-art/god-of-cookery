import { GOODS } from './data.mjs';
import { roll } from './model.mjs';

export const INSPECTION_LIMIT=3;
export function basketQuality(seed,day,good,surface) {
  const draw=roll(seed,`${day}:${good}:basket-floor`);
  if (draw<.34) return {grade:'stale',fresh:Math.max(61,surface-29),decay:1.7,gift:0};
  if (draw>.68) return {grade:'prime',fresh:Math.min(100,surface+10),decay:.8,gift:1};
  return {grade:'even',fresh:surface,decay:1,gift:0};
}

export function basketClue(key,grade) {
  const clue=key==='fish'?'翻看鱼鳃':key==='bamboo'?'掀开笋壳':key==='mushroom'?'轻掐菌褶':`拨开${GOODS[key].name}底层`;
  return clue+' · '+{stale:'潮黏发暗，底层是陈货',prime:'透亮紧实，上货赠一份',even:'表里一致，筐底清爽'}[grade];
}

export function haggle(lot,price,move,hasRival) {
  const round=(lot.auction?.round??0)+1;
  if (move==='drop') return {status:'lost',bid:lot.auction.rival,round};
  if (!hasRival||price>lot.benchmark) return {status:'won',bid:price,round};
  if (move==='cap'||round===3) return {status:'lost',bid:Math.max(price,lot.auction?.rival??price),round};
  const rival=Math.min(lot.benchmark,price+Math.max(1,Math.floor((lot.benchmark-price)*.36)));
  return {status:'open',round,bid:price,rival,response:rival>=lot.benchmark-2?'咬牙死跟':'小幅跟价'};
}
