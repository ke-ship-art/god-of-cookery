import { GOODS, GRADES, GUESTS, METHODS, REGIONS, SEASONINGS, SOLAR_TERMS, STAFF } from './data.mjs';

export const clamp = (value, min=0, max=100) => Math.max(min, Math.min(max, value));
export const round = (value, places=0) => Math.round(value * 10 ** places) / 10 ** places;
export const mean = values => values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
export const TERM_LENGTH = 4;
export const SEQUENCES = {
  bloom:{label:'先炝底油',hint:'香与镬气上扬，久炒会损酸。'},
  edge:{label:'起锅前烹醋',hint:'保住锅边酸香，油香较轻。'},
  glaze:{label:'后勾芡锁鲜',hint:'留鲜护汁，镬气稍收。'},
};
export function seasonFor(day) {
  const offset=Math.max(0,Math.floor(day)-1);
  return {...SOLAR_TERMS[Math.floor(offset/TERM_LENGTH)%SOLAR_TERMS.length],dayInTerm:offset%TERM_LENGTH+1};
}
export function seasonSupply(good, day) {
  const inSeason=!!good.term&&good.term===seasonFor(day).key;
  if (!good.term||inSeason) return {inSeason,qty:good.lot,price:good.price,retailLimit:6};
  return {inSeason,qty:2,price:good.price*3,retailLimit:2};
}
export function seasonalRecipe(recipe,day) {
  return day!==undefined&&[recipe.main,recipe.side].some(good=>GOODS[good].term===seasonFor(day).key);
}
export function roll(seed, key) {
  let hash = seed ^ 2166136261;
  for (const ch of String(key)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 2246822507);
  hash ^= hash >>> 13;
  return (hash >>> 0) / 4294967296;
}

function baseFlavor(recipe, factors={}) {
  const { freshness=100, cut=100, fire=100 } = factors;
  const main = GOODS[recipe.main].profile;
  const side = GOODS[recipe.side].profile;
  const season = SEASONINGS[recipe.season].profile;
  const method = METHODS[recipe.method];
  const boost = [2,2.25,3.4,1.5,0,1.8,3.2];
  const levels = [recipe.salt,recipe.sweet,recipe.acid,recipe.oil,0,recipe.oil,recipe.oil];
  const blend = main.map((value, index) => value * .49 + side[index] * .19 + season[index] * .52 + boost[index] * levels[index]);
  blend[4] = blend[4] * (.56 + freshness * .0044) + cut * .065;
  blend[5] = (blend[5] * .69 + method.aroma * .31) * (.67 + fire * .0033);
  blend[6] = (blend[6] * .32 + method.wok * .68) * (.25 + fire * .0075);
  const process=recipe.sequence;
  if (process==='bloom') {
    blend[2]*=.72;blend[5]*=1.18;blend[6]*=1.12;
  } else if (process==='edge') {
    blend[2]=blend[2]*1.16+4;blend[5]*=.92;blend[6]*=1.04;
  } else if (process==='glaze') {
    blend[4]=blend[4]*1.13+5;blend[5]*=1.05;blend[6]*=.86;
  }
  blend[6] += factors.wokBonus??0;
  return blend.map(value => round(clamp(value)));
}
function withSeason(profile, inSeason) {
  return inSeason?profile.map((value,index)=>index===4||index===5?round(clamp(value*1.2)):value):profile;
}
export function flavor(recipe, factors={}) {
  return withSeason(baseFlavor(recipe,factors),seasonalRecipe(recipe,factors.day));
}

export function affinity(profile, guest) {
  const {target, weights} = GUESTS[guest];
  const distance = profile.reduce((sum, value, i) => sum + Math.abs(value - target[i]) * weights[i], 0);
  return round(clamp(100 - 1.45 * distance / weights.reduce((a,b) => a+b)));
}

export function quality(recipe, factors={}, guest='gourmet') {
  const { freshness=100, cut=100, fire=100, plate=100 } = factors;
  const base=baseFlavor(recipe,factors);
  const inSeason=seasonalRecipe(recipe,factors.day);
  const profile=withSeason(base,inSeason);
  const match=values=>round(clamp(100-1.55*mean(values.map((v,i)=>Math.abs(v-REGIONS[recipe.region].target[i])))));
  // Seasonal aroma and umami can exceed a style's target without penalizing the dish.
  const regional=inSeason?Math.max(match(base),match(profile)):match(profile);
  const fit=inSeason?Math.max(affinity(base,guest),affinity(profile,guest)):affinity(profile,guest);
  const score = round(clamp(freshness * .13 + cut * .11 + fire * .25 + plate * .09 + regional * .23 + fit * .19 + (inSeason?3:0)));
  return { profile, regional, fit, score, grade:gradeFor(score) };
}

export const gradeFor = score => GRADES[score >= 92 ? 3 : score >= 83 ? 2 : score >= 69 ? 1 : 0];
export const signaturePremium = score => score >= 92 ? 65 : score >= 83 ? 40 : 0;

export function cleanRecipe(draft, day, id) {
  if (!draft || typeof draft !== 'object') return null;
  const name = typeof draft.name === 'string' ? draft.name.trim().slice(0,16) : '';
  const has = (obj,key) => Object.hasOwn(obj,key);
  if (!name || !has(REGIONS,draft.region) || REGIONS[draft.region].unlock > day ||
    !has(GOODS,draft.main) || !has(GOODS,draft.side) || !has(SEASONINGS,draft.season) || !has(METHODS,draft.method)) return null;
  const numeric = ['salt','sweet','acid','oil','price','course'];
  if (!numeric.every(key => draft[key] !== '' && Number.isFinite(Number(draft[key])))) return null;
  const levels = Object.fromEntries(numeric.slice(0,4).map(key => [key,round(clamp(Number(draft[key]),0,10))]));
  const art = { 川菜:'kung',湘菜:'kung',粤菜:'grouper',浙菜:'grouper',鲁菜:'smoked',徽菜:'smoked',淮扬菜:'lion',闽菜:'lion' };
  const seasonalArt={bamboo:'lion',yellowcrab:'grouper',autumncrab:'grouper',lamb:'lion'};
  let image=seasonalArt[draft.main]??art[draft.region];
  if (['duel-secret','home-plate','rival-plate'].includes(id)) image=draft.main==='lamb'?'lion':'grouper';
  if (id.startsWith('custom')&&!GOODS[draft.main].term) {
    if (draft.main==='fish') image='grouper';
    else if (['炖','煨'].includes(draft.method) || draft.main!=='chicken') image='lion';
    else image=['烤','蒸'].includes(draft.method)?'smoked':'kung';
  }
  return {
    id, name, region:draft.region, main:draft.main, side:draft.side, season:draft.season, method:draft.method, ...levels,
    price:round(clamp(Number(draft.price),8,168)), course:round(clamp(Number(draft.course),0,2)),
    image, enabled:Boolean(draft.enabled),...(has(SEQUENCES,draft.sequence)?{sequence:draft.sequence}:{}),
  };
}

export function needs(recipe) {
  const amounts = {};
  for (const key of [recipe.main,recipe.side]) amounts[key] = (amounts[key] || 0) + 1;
  return amounts;
}

export function freshness(lot, day, elapsed=0) {
  return round(clamp(lot.initial * (1 - Math.max(0, day - lot.day + elapsed / 720) * (lot.decay??1) / GOODS[lot.good].shelf)));
}

export function available(lots, good, day, elapsed=0) {
  return lots.filter(lot => lot.good === good && freshness(lot,day,elapsed) > 0).reduce((n,lot) => n+lot.qty,0);
}

export function withdraw(lots, recipe, day, elapsed=0, rotation="fifo") {
  const demand = needs(recipe);
  if (Object.entries(demand).some(([key,qty]) => available(lots,key,day,elapsed) < qty)) return null;
  const copy = lots.map(lot => ({...lot}));
  const ordered = copy.toSorted((a,b) => (freshness(a,day,elapsed) - freshness(b,day,elapsed)) * (rotation==="fresh"?-1:1));
  const used = [];
  for (const lot of ordered) {
    if (!demand[lot.good]) continue;
    const fresh = freshness(lot,day,elapsed);
    if (!fresh) continue;
    const qty = Math.min(lot.qty,demand[lot.good]);
    demand[lot.good] -= qty;
    lot.qty -= qty;
    used.push(...Array(qty).fill({ fresh, cost:lot.cost }));
  }
  return { lots:copy.filter(lot => lot.qty > 0), freshness:mean(used.map(item => item.fresh)), cost:used.reduce((n,item) => n+item.cost,0) };
}

const SCORCH_LIMIT = 130;
const OVERCOOK_LIMIT = 8;
export const fireDoseLimit = method => method.max+OVERCOOK_LIMIT;
const SCORCH_WARNING = 12;
const OVERCOOK_SCORCH = 15;
export const fireCutoff = (job, method) => job.dose>=fireDoseLimit(method)||job.scorch>=SCORCH_LIMIT;
export const fireFault = (job, method, margin=0) => job.scorch>SCORCH_WARNING+margin*4||job.dose>method.max+margin
  ? '焦苦' : job.dose<method.min*.65?'生腥':job.dose<method.min-margin?'寡淡':'';

export const boilDose = method => method.ideal*.35;
export function fireRates(job, method) {
  const heat=job.heat;
  if (job.manual&&method.water) {
    const boiling=job.dose>=boilDose(method)-1e-7;
    return {dose:[0,1,1.18,1.45][heat],scorch:boiling?[0,0,4.8,12][heat]:0};
  }
  if (job.manual&&method.wokFire) {
    return {dose:[0,.49,.77,1][heat],scorch:heat===3&&job.dose>=method.ideal-1e-7?4:0};
  }
  const ratios = [0, .47, .76, 1];
  return {
    dose:heat === method.heat ? 1 : Math.min(1.12,.8*ratios[heat]/ratios[method.heat]),
    scorch:Math.max(0,heat-method.heat)*(method.heat===1?9:5),
  };
}

export function integrateFire(job, delta, method) {
  const rates=fireRates(job,method);
  const boundary=job.manual?(method.water?boilDose(method):method.wokFire?method.ideal:Infinity):Infinity;
  const before=job.dose<boundary-1e-7&&rates.dose>0?Math.min(delta,(boundary-job.dose)/rates.dose):delta;
  const reached=job.dose+before*rates.dose;
  const later=fireRates({...job,dose:reached},method);
  const dose=reached+(delta-before)*later.dose;
  const scorch=job.scorch+before*rates.scorch+(delta-before)*later.scorch+Math.max(0,dose-Math.max(job.dose,method.max))*OVERCOOK_SCORCH;
  return {dose:round(dose,8),scorch:round(scorch,8)};
}

export function stoveStatus(job, method) {
  if (job.dose>method.max || job.scorch>SCORCH_WARNING) {
    const rates=fireRates(job,method);
    if (!rates.dose&&!rates.scorch) return {phase:'warning',remaining:Infinity};
    const untilMax=Math.max(0,(method.max-job.dose)/rates.dose);
    const remainingScorch=Math.max(0,SCORCH_LIMIT-job.scorch);
    const scorchToMax=untilMax*rates.scorch;
    const untilScorch=rates.scorch>0&&remainingScorch<=scorchToMax
      ? remainingScorch/rates.scorch
      : untilMax+(remainingScorch-scorchToMax)/(rates.scorch+OVERCOOK_SCORCH*rates.dose);
    const untilDose=(fireDoseLimit(method)-job.dose)/rates.dose;
    return { phase:'warning', remaining:Math.max(0,Math.min(untilDose,untilScorch)) };
  }
  return { phase:job.dose>=method.min?'golden':'warming' };
}

export function fireScore(dose, scorch, method) {
  const error = Math.abs(dose - method.ideal) / method.ideal;
  return round(clamp(100 - error * (dose < method.min ? 145 : 78) - scorch));
}

export function plateHeat(job,elapsed,threshold=null) {
  const seconds=Math.max(0,elapsed-(job.heldAt??elapsed));
  const fire=clamp((job.fire??0)-Math.max(0,seconds-(job.quick?4:job.manual?2.4:4))*1.8);
  return {seconds,fire,warning:threshold!==null&&fire<threshold};
}

export const prepSeconds = helper => STAFF[helper]?.prep??4.2;
export const passSeconds = helper => STAFF[helper]?.pass??3.2;
export function kitchenGrade(seed,day,job,station) {
  const draw=roll(seed,day+job.id+station);
  if (station==='prep') return job.helper==='lin'&&draw<.18?72:STAFF[job.helper]?.cut??86;
  if (station==='pass') return job.passer==='chen'?100:job.passer==='lin'?(draw<.16?78:94):job.passer==='zhou'?96:90;
  if (job.master) return 100;
  const grade=job.helper==='zhou'?96:83;
  return clamp(grade+Math.floor(draw*5)+(job.toss?.boost??0)-job.scorch);
}
