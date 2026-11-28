import { BANQUETS, BANQUET_COURSES, CORONATION, GOODS, REGIONS } from './data.mjs';
import { available, clamp, mean, needs, round, seasonFor, seasonalRecipe } from './model.mjs';

export function duelBrief(day) {
  const term=seasonFor(day).key;
  const [main,methods]=({spring:['fish',['蒸','熘']],summer:['yellowcrab',['爆','蒸']],
    autumn:['autumncrab',['炒','蒸']],winter:['lamb',['煨','炖']]})[term];
  return {main,methods,title:GOODS[main].name+'压轴大菜'};
}

export function banquetCourse(recipe) {
  if (recipe.course===0) return 'cold';
  if (recipe.course===2&&['煨','炖'].includes(recipe.method)) return 'soup';
  return 'hot';
}

export function banquetStock(state, includeReservation=true) {
  const stock=Object.fromEntries(Object.keys(GOODS).map(key=>[key,available(state.stock,key,state.day,state.elapsed)]));
  const queued=state.jobs.filter(job=>job.stage==='raw').map(job=>job.recipe);
  const reserved=includeReservation&&state.banquet?.status==='reserved'?state.banquet.menu:[];
  for (const id of [...queued,...reserved]) {
    const recipe=state.recipes.find(item=>item.id===id);
    if (!recipe) continue;
    for (const [good,qty] of Object.entries(needs(recipe))) stock[good]-=qty;
  }
  return stock;
}

export const standingTier = standing => Math.floor(Math.max(0,standing)/4);
export const defenseDiscount = standing => Math.min(30,standingTier(standing)*10);
export const defenseCost = (base,standing) => Math.ceil(base*(100-defenseDiscount(standing))/100);
export const banquetTip = (contract,standing) => round(contract.tip*(10+standingTier(standing))/10);
export const banquetUnlocked = (contract,state) => state.standing>=(contract.unlockStanding??0);
export const signatureGrade = contract => contract.minSignature===92?'传世珍馐':'绝味以上';
export const coronationUnlocked = state => state.expanded&&state.won;

export function coronationProgress(state) {
  const best=state.recipes.reduce((score,recipe)=>Math.max(score,recipe.signature?.score??0),0);
  return [
    {label:'官绅声望',value:state.standing,target:CORONATION.standing},
    {label:'传世珍馐',value:Number(best>=CORONATION.signature),target:1},
    {label:'账房银钱',value:state.cash,target:CORONATION.cash,money:true},
    {label:'酒楼声望',value:state.rep,target:CORONATION.reputation},
    {label:'御宴完美结席',value:Number(!!state.royalPerfectDay),target:1},
  ];
}

export function banquetCandidates(state, slot) {
  return state.recipes.filter(recipe=>recipe.enabled&&REGIONS[recipe.region].unlock<=state.day&&banquetCourse(recipe)===slot);
}

export function banquetBlockers(state,contract) {
  if (!banquetUnlocked(contract,state)) return ['官绅声望 '+state.standing+' / '+contract.unlockStanding];
  const available=Object.fromEntries(Object.keys(BANQUET_COURSES).map(slot=>[slot,banquetCandidates(state,slot)]));
  const listed=[...new Set(contract.slots)].flatMap(slot=>available[slot]);
  const allowed=state.recipes.filter(r=>REGIONS[r.region].unlock<=state.day&&contract.slots.includes(banquetCourse(r)));
  const meetsGrade=r=>(r.signature?.score??0)>=contract.minSignature;
  const inSeason=r=>seasonalRecipe(r,state.day);
  const messages=[];
  if (!listed.some(meetsGrade)) messages.push(allowed.some(meetsGrade)?'请挂牌'+signatureGrade(contract)+'招牌菜':'缺'+signatureGrade(contract)+'招牌菜');
  if (contract.seasonal&&!listed.some(inSeason)) messages.push(allowed.some(inSeason)?'请挂牌当季旬味菜':'缺当季旬味菜');
  if (contract.seasonal&&listed.some(meetsGrade)&&listed.some(inSeason)) {
    const canPair=listed.filter(meetsGrade).some(signature=>listed.filter(inSeason).some(seasonal=>{
      if (seasonal.id===signature.id||banquetCourse(seasonal)!==banquetCourse(signature)) return true;
      return contract.slots.filter(slot=>slot===banquetCourse(signature)).length>=2;
    }));
    if (!canPair) messages.push('招牌菜与旬味菜争用同一菜位，请更换挂牌菜');
  }
  const shortages=Object.entries(BANQUET_COURSES).flatMap(([slot,label])=>{
    const missing=contract.slots.filter(item=>item===slot).length-available[slot].length;
    return missing>0?[label+' '+missing+' 道']:[];
  });
  if (shortages.length) messages.push('还需挂牌'+shortages.join('、'));
  return messages;
}

export function banquetIngredients(state,menu) {
  const free=banquetStock(state,false);
  const usage={};
  const before=menu.map(id=>{
    const remaining={...free};
    for (const [good,amount] of Object.entries(usage)) remaining[good]-=amount;
    const recipe=state.recipes.find(item=>item.id===id);
    if (recipe) for (const [good,qty] of Object.entries(needs(recipe))) usage[good]=(usage[good]??0)+qty;
    return remaining;
  });
  const totals=Object.entries(usage).map(([good,used])=>({good,used,free:free[good],remaining:free[good]-used}));
  return {before,totals};
}

export function checkBanquet(state,key,menu) {
  const contract=Object.hasOwn(BANQUETS,key)?BANQUETS[key]:null;
  if (!contract||!Array.isArray(menu)||menu.length!==contract.slots.length) return {error:'请配齐请帖要求的全部菜位。'};
  if (!banquetUnlocked(contract,state)) return {error:'官绅声望至少 '+contract.unlockStanding+' 才能接御宴。'};
  if (new Set(menu).size!==menu.length) return {error:'同一席宴请不能重复点同一道菜。'};
  const recipes=menu.map(id=>state.recipes.find(recipe=>recipe.id===id));
  if (recipes.some(recipe=>!recipe?.enabled||REGIONS[recipe.region].unlock>state.day)) return {error:'请为每个菜位选择已挂牌的菜。'};
  if (recipes.some((recipe,i)=>banquetCourse(recipe)!==contract.slots[i])) return {error:'席菜的冷盘、热菜或汤品与请帖不符。'};
  if (!recipes.some(recipe=>(recipe.signature?.score??0)>=contract.minSignature)) {
    return {error:'此席至少需要一道'+signatureGrade(contract)+'招牌菜。'};
  }
  if (contract.seasonal&&!recipes.some(recipe=>seasonalRecipe(recipe,state.day))) return {error:'文人诗会至少需要一道本节气的旬味菜。'};
  const shortages=banquetIngredients(state,menu).totals.filter(item=>item.remaining<0);
  if (shortages.length) return {shortages,error:'请补货 · '+shortages.map(item=>GOODS[item.good].name+' 缺 '+(-item.remaining)+' 份').join('、')+'。'};
  return {recipes,total:contract.fee+recipes.reduce((sum,recipe)=>sum+recipe.price,0)};
}

export function banquetOutcome(table, contract, standing=0, fires=[]) {
  const pacing=mean(table.intervals.map(gap=>Math.max(0,gap-contract.cadence)));
  const score=round(clamp(mean(table.scores)+5-pacing*.85));
  const tip=banquetTip(contract,standing);
  const worstDish=Math.min(...table.scores);
  const rules=contract.perfection;
  if (rules) {
    const count=contract.slots.length;
    const perfect=table.scores.length===count&&fires.length===count&&table.intervals.length===count-1
      &&score>=rules.score&&worstDish>=rules.dish&&fires.every(fire=>fire>=rules.heat)
      &&table.intervals.every(gap=>gap<=rules.interval);
    if (perfect) return {score,tip,standing:contract.standing,perfect};
    return {score,tip:score>=82&&worstDish>=68?round(tip*.45):0,standing:0,perfect:false};
  }
  if (score>=92&&worstDish>=80) return {score,tip,standing:contract.standing};
  if (score>=82&&worstDish>=68) return {score,tip:round(tip*.45),standing:Math.ceil(contract.standing/2)};
  return {score,tip:0,standing:0};
}

export function tastingWindow(table,elapsed) {
  const contract=BANQUETS[table.banquet];
  if (!contract?.perfection||table.status!=='waiting'||!table.served||!Number.isFinite(table.lastDishAt)) return null;
  const limit=contract.perfection.interval;
  const duration=table.teaAtCourse===table.served?table.deadline-table.lastDishAt:contract.gap;
  return {limit,marker:(duration-limit)/duration*100,late:elapsed-table.lastDishAt>limit};
}

export function banquetRequirements(contract) {
  return Object.entries(BANQUET_COURSES).map(([key,label])=>contract.slots.filter(slot=>slot===key).length+' '+label).join(' · ');
}
