import { BANQUETS, DUEL, FLAVORS, GOODS, GUESTS, METHODS, PACES, RECIPES, REGIONS, STAFF, STAFF_ROLES } from './data.mjs';
import { banquetCourse, duelBrief } from './banquets.mjs';
import { createGame, marketFor, OPENING_PATIENCE, SPEEDS, stoveCount, VERSION } from './game.mjs';
import { cleanRecipe, prepSeconds, round, seasonalRecipe, signaturePremium } from './model.mjs';
import { ENCOUNTERS } from './service-events.mjs';
import { armFire } from './craft.mjs';
import { competitionRecipe, DUEL_SECONDS } from './duel-craft.mjs';

export const SAVE_KEY='god-of-cookery.save';
const LEGACY_KEYS=['god-of-cookery.save.v2','god-of-cookery.save.v1'];
const phaseNames = { market:'morning', kitchen:'service', report:'night' };
const stageNames = ['raw','prep','ready','cook','plate','served','waste'];
const finite = (n, fallback=0) => typeof n==='number'&&Number.isFinite(n)?n:fallback;
const within = (n,low,high) => Number.isFinite(n)&&n>=low&&n<=high;
const record = object => object && typeof object==='object' && !Array.isArray(object);
const validId = value => typeof value==='string' && /^[a-zA-Z0-9-]{1,40}$/.test(value);

// v1 used inventory totals and the market/kitchen/report phase names.
// v2 stored batches, but used enabledMenu rather than per-recipe flags.
// v3 saves predate the extra wait time on the first two tables.
export function migrateSave(payload) {
  if (!record(payload)||![1,2,3,4,5,6,7,8,VERSION].includes(payload.version)) return null;
  let old=payload;
  if (old.version===1) {
    const stock=record(old.inventory)?Object.entries(old.inventory).flatMap(([good,qty])=>
      Object.hasOwn(GOODS,good)&&Number.isInteger(qty)&&qty>0?[{good,qty,initial:95,day:old.day??1,cost:GOODS[good].price}]:[]):[];
    old={...old,version:2,stock,phase:phaseNames[old.phase]||old.phase};
  }
  if (old.version===2) {
    const recipes=(Array.isArray(old.recipes)?old.recipes:RECIPES).map(r=>
      record(r)?{...r,enabled:Array.isArray(old.enabledMenu)?old.enabledMenu.includes(r.id):r.enabled}:r);
    old={...old,version:3,recipes};
  }
  if (old.version===3) {
    const tables=old.day===1&&old.phase==='service'&&Array.isArray(old.tables)
      ? old.tables.map((table,index)=>{
        if (index>1||table?.status!=='waiting'||!Number.isFinite(table.patience)||!Number.isFinite(table.deadline)) return table;
        return {...table,patience:table.patience+OPENING_PATIENCE,deadline:table.deadline+OPENING_PATIENCE*(table.served ? .74 : 1)};
      })
      : old.tables;
    old={...old,version:4,tables};
  }
  if (old.version===4) old={...old,version:5,expanded:false,standing:0,banquet:null};
  if (old.version===5) old={...old,version:6,royalPerfectDay:null,crownedDay:null};
  if (old.version===6) {
    // Keep today's contract, quota and staffing rules. The new cycle begins with the next morning.
    const duelStart=Math.max(DUEL.firstDay,finite(old.day)+1);
    old={...old,version:7,duelStart,rivalQuietUntil:0,duel:null};
  }
  if (old.version===7) old={...old,version:8,speed:1,masterAt:0,rushAt:0,priorityTable:null};
  if (old.version===8) old={...old,version:VERSION,basketChecks:0,rivalDebt:0,trial:null,focusUntil:0};
  return old;
}

function savedBanquet(state,value) {
  if (!state.expanded||!record(value)||!Object.hasOwn(BANQUETS,value.type)) return null;
  const contract=BANQUETS[value.type];
  const validStatus=state.phase==='morning'?['reserved']:['night','duel'].includes(state.phase)?['paid','failed']:['reserved','seated','paid','failed'];
  if (!validStatus.includes(value.status)||!within(value.total,contract.fee,contract.fee+168*contract.slots.length)
    ||!Array.isArray(value.menu)||value.menu.length!==contract.slots.length||new Set(value.menu).size!==value.menu.length) return null;
  const recipes=value.menu.map(id=>state.recipes.find(recipe=>recipe.id===id));
  if (recipes.some((recipe,i)=>!recipe||banquetCourse(recipe)!==contract.slots[i]||(value.status==='reserved'&&!recipe.enabled))
    ||!recipes.some(recipe=>(recipe.signature?.score??0)>=contract.minSignature)
    ||(contract.seasonal&&!recipes.some(recipe=>seasonalRecipe(recipe,state.day)))) return null;
  return {type:value.type,menu:[...value.menu],total:value.total,status:value.status};
}

const validResult = result => record(result)&&within(result.score,0,100)&&Array.isArray(result.profile)&&
  result.profile.length===FLAVORS.length&&result.profile.every(n=>within(n,0,100));

function restoreWork(job) {
  if (!record(job)||!['prep','cook','plate'].includes(job.stage)||!within(job.fresh,0,100)) return null;
  if (job.stage==='cook'&&(!within(job.dose,0,150)||!within(job.scorch,0,1000)||!Number.isInteger(job.heat)||!within(job.heat,0,3)||
    !within(job.rescueAt,0,100)||!within(job.fireDeadline,0,100))) return null;
  const restored={stage:job.stage,fresh:job.fresh};
  for (const key of ['at','cut','fire','dose','scorch','heat','cookUntil','rescueAt','heldAt','fireDeadline','lastCut','lastToss','tosses']) {
    if (within(job[key],0,1000)) restored[key]=job[key];
  }
  for (const key of ['poured','manual','sparked']) if (job[key]===true) restored[key]=true;
  if (Array.isArray(job.cuts)) restored.cuts=job.cuts.filter(n=>within(n,0,100)).slice(0,3);
  if (['clean','early','late'].includes(job.toss?.timing)&&within(job.toss.boost,0,40)) restored.toss={...job.toss};
  if (['','寡淡','生腥','焦苦'].includes(job.fireFault)) restored.fireFault=job.fireFault;
  return restored;
}

function savedSide(value,brief,day,rival) {
  if (!brief.methods.includes(value?.recipe?.method)||value.recipe.main!==brief.main) return null;
  const recipe=cleanRecipe(value.recipe,day,rival?'rival-plate':'home-plate');
  const job=restoreWork(value.job);
  if (!recipe||!job||!recipe.sequence) return null;
  // Reconstruct the fixed public contest recipe instead of accepting arbitrary judge inputs.
  const side={recipe:competitionRecipe(brief,recipe.method,recipe.sequence,recipe.season,rival),job};
  if (rival) {
    if (!within(value.start,1,8)||!within(value.change,value.start,25)||!within(value.pull,value.change,DUEL_SECONDS)) return null;
    Object.assign(side,{start:value.start,change:value.change,pull:value.pull});
  }
  if (validResult(value.result)) side.result=structuredClone(value.result);
  return side;
}

export function hydrateSave(payload) {
  const old=migrateSave(payload);
  if (!old||!Number.isSafeInteger(old.day)||old.day<1||!Number.isFinite(old.cash)) return null;
  const base=createGame(finite(old.seed,63829));
  const state={...base,day:old.day,cash:old.cash,rep:within(old.rep,0,100)?old.rep:base.rep,gold:!!old.gold,won:!!old.won};
  const seen=new Set();
  const current=Array.isArray(old.recipes)?old.recipes:[];
  state.recipes=[...current,...RECIPES.filter(r=>!current.some(c=>c?.id===r.id))].flatMap(r=>{
    if (!record(r)||!validId(r.id)||seen.has(r.id)) return [];
    const recipe=cleanRecipe(r,Math.max(5,state.day),r.id);
    if (!recipe) return [];
    const imprint=r.signature;
    if (r.id.startsWith('custom')&&record(imprint)&&Number.isInteger(imprint.day)&&within(imprint.day,1,state.day)
      &&Number.isInteger(imprint.score)&&within(imprint.score,83,100)&&Object.hasOwn(GUESTS,imprint.guest)
      &&Array.isArray(imprint.profile)&&imprint.profile.length===FLAVORS.length&&imprint.profile.every(n=>within(n,0,100))) {
      recipe.signature={day:imprint.day,score:imprint.score,profile:imprint.profile,guest:imprint.guest};
    }
    seen.add(r.id);
    return [{...recipe,enabled:recipe.enabled&&REGIONS[recipe.region].unlock<=state.day}];
  });
  if (Array.isArray(old.stock)) {
    state.stock=old.stock.filter(l=>record(l)&&Object.hasOwn(GOODS,l.good)&&Number.isInteger(l.qty)&&within(l.qty,1,500)
      &&within(l.initial,0,100)&&within(l.day,1,state.day)&&within(l.cost,0,100000)).map(({good,qty,initial,day,cost,decay})=>
        ({good,qty,initial,day,cost,...(within(decay,.5,2)?{decay}:{})}));
  } else if (state.day>1) state.stock=[];
  state.market=marketFor(state.day,state.seed);
  for (const [key,lot] of Object.entries(state.market)) {
    const m=old.market?.[key];
    if (record(m)&&['open','won','lost'].includes(m.status)&&within(m.bid,0,1e9)&&within(m.retail,0,6)) {
      Object.assign(lot,{status:m.status,bid:m.bid,retail:m.retail});
      if (m.inspected===true) lot.inspected=true;
      if ([1,2,3].includes(m.rounds)) lot.rounds=m.rounds;
      const a=m.auction;
      if (m.status==='open'&&[1,2].includes(a?.round)&&within(a.bid,1,1e9)&&within(a.rival,a.bid,1e9)&&['咬牙死跟','小幅跟价'].includes(a.response)) {
        lot.auction={status:'open',round:a.round,bid:a.bid,rival:a.rival,response:a.response};
      }
      if (within(m.settled?.qty,1,50)&&within(m.settled.opening,1,10000)&&within(m.settled.benchmark,1,10000)) {
        lot.settled={qty:m.settled.qty,opening:m.settled.opening,benchmark:m.settled.benchmark};
      }
    }
  }
  if (Array.isArray(old.staff)) {
    const keys=new Set(), roles=new Set();
    state.staff=old.staff.flatMap(m=>{
      if (!record(m)||!Object.hasOwn(STAFF,m.key)||keys.has(m.key)) return [];
      keys.add(m.key);
      const role=Object.hasOwn(STAFF_ROLES,m.role)&&!roles.has(m.role)&&(!m.role.startsWith('stove')||STAFF[m.key].auto)&&
        (m.role!=='stove-three'||old.expanded===true)?m.role:'off';
      if(role!=='off') roles.add(role);
      return [{key:m.key,role}];
    });
  }
  state.pace=Object.hasOwn(PACES,old.pace)?old.pace:base.pace;
  state.rotation=old.rotation==='fresh'?'fresh':'fifo';
  state.rivalChoice=['contract','switch','retain','train','audit','reserve'].includes(old.rivalChoice)?old.rivalChoice:'';
  state.basketChecks=Number.isInteger(old.basketChecks)&&within(old.basketChecks,0,3)?old.basketChecks:0;
  state.rivalDebt=within(old.rivalDebt,0,160)?old.rivalDebt:0;
  state.inspections=Math.max(0,finite(old.inspections));
  state.elapsed=Math.max(0,finite(old.elapsed));
  state.arrivals=Math.max(0,finite(old.arrivals));
  state.signatureAttempted=Boolean(old.signatureAttempted);
  state.closing=Boolean(old.closing);
  state.expanded=old.expanded===true;
  state.standing=Number.isSafeInteger(old.standing)&&old.standing>=0?old.standing:0;
  state.streak=Number.isSafeInteger(old.streak)&&old.streak>=0?old.streak:0;
  const attainedDay=(day,earliest=1)=>Number.isSafeInteger(day)&&within(day,earliest,state.day)?day:null;
  state.royalPerfectDay=state.expanded?attainedDay(old.royalPerfectDay):null;
  state.crownedDay=state.won&&state.royalPerfectDay?attainedDay(old.crownedDay,state.royalPerfectDay):null;
  state.ledger=Object.fromEntries(Object.entries(base.ledger).map(([key,value])=>[key,finite(old.ledger?.[key],value)]));
  state.notes=Array.isArray(old.notes)?old.notes.filter(n=>record(n)&&typeof n.text==='string'&&Number.isFinite(n.day))
    .slice(0,30).map(n=>({day:n.day,text:n.text.slice(0,280),kind:['warn','good','service'].includes(n.kind)?n.kind:'info'})):base.notes;
  state.history=Array.isArray(old.history)?old.history.filter(record).slice(0,30).map(n=>
    Object.fromEntries(['day','net','tables','rep','cash',...Object.keys(base.ledger)].map(key=>[key,finite(n[key])]))):[];
  state.phase=['service','duel','night'].includes(old.phase)?old.phase:'morning';
  state.speed=SPEEDS.includes(old.speed)?old.speed:1;
  state.masterAt=Math.max(0,finite(old.masterAt));
  state.focusUntil=Math.max(0,finite(old.focusUntil));
  state.rushAt=Math.max(0,finite(old.rushAt));
  if (Number.isSafeInteger(old.duelStart)&&within(old.duelStart,DUEL.firstDay,Math.max(DUEL.firstDay,state.day+1))) {
    state.duelStart=old.duelStart;
  }
  if (Number.isSafeInteger(old.rivalQuietUntil)&&within(old.rivalQuietUntil,0,state.day+DUEL.closedDays)) {
    state.rivalQuietUntil=old.rivalQuietUntil;
  }
  const duel=old.duel;
  if (duel?.status==='declined'||(duel?.status==='accepted'&&state.phase!=='night')) state.duel={status:duel.status};
  const brief=duelBrief(state.day);
  if (state.phase==='duel') {
    const rival=savedSide(duel?.rival,brief,state.day,true);
    const player=duel?.player?savedSide(duel.player,brief,state.day,false):null;
    if (duel?.status!=='playing'||!rival||duel.player&&!player||!within(duel.elapsed,0,DUEL_SECONDS)) return null;
    state.duel={status:'playing',brief,elapsed:duel.elapsed,player,rival};
  }
  if (state.phase==='night'&&['won','lost'].includes(duel?.status)&&within(duel.player,0,100)&&within(duel.rival,0,100)) {
    state.duel={status:duel.status,player:duel.player,rival:duel.rival};
    const home=savedSide(duel.home,brief,state.day,false),opponent=savedSide(duel.opponent,brief,state.day,true);
    if (home&&opponent) Object.assign(state.duel,{home,opponent});
  }
  if (state.phase==='morning'&&old.trial&&within(old.trial.elapsed,0,40)&&Object.hasOwn(GUESTS,old.trial.guest)&&
    validId(old.trial.recipe?.id)&&old.trial.recipe.id.startsWith('custom')&&!seen.has(old.trial.recipe.id)) {
    const recipe=cleanRecipe(old.trial.recipe,state.day,old.trial.recipe.id),job=restoreWork(old.trial.job);
    if (recipe&&job?.stage==='cook'&&job.rescueAt>=old.trial.elapsed) state.trial={recipe,job,guest:old.trial.guest,elapsed:old.trial.elapsed};
  }
  state.banquet=savedBanquet(state,old.banquet);
  if (Array.isArray(old.tables)&&Array.isArray(old.jobs)&&state.phase!=='morning') {
    state.tables=old.tables.filter(t=>record(t)&&validId(t.id)&&Object.hasOwn(GUESTS,t.guest)&&['waiting','left','paid'].includes(t.status)
      &&['number','patience','deadline','total','served'].every(key=>Number.isFinite(t[key]))&&Array.isArray(t.scores)&&t.scores.every(Number.isFinite)
      &&(!t.banquet||(state.banquet?.type===t.banquet&&state.banquet.status!=='reserved'
        &&Array.isArray(t.intervals)&&t.intervals.every(n=>within(n,0,300))&&(t.lastDishAt===undefined||Number.isFinite(t.lastDishAt))))).map(table=>({...table}));
    state.jobs=old.jobs.filter(j=>{
      if (!record(j)||!validId(j.id)||!seen.has(j.recipe)||!stageNames.includes(j.stage)||!within(j.course,0,2)) return false;
      const table=state.tables.find(t=>t.id===j.table);
      return table&&(!table.banquet||(Number.isInteger(j.sequence)&&state.banquet.menu[j.sequence]===j.recipe))
        &&(!j.helper||Object.hasOwn(STAFF,j.helper))&&(!j.passer||Object.hasOwn(STAFF,j.passer))
        &&(j.stage!=='prep'||Number.isFinite(j.at))
        &&(j.stage!=='cook'||(Number.isInteger(j.station)&&within(j.station,0,stoveCount(state)-1)&&Number.isInteger(j.heat)&&within(j.heat,0,3)&&Number.isFinite(j.dose)&&Number.isFinite(j.scorch)));
    });
    let hadEncounter=false;
    for (const table of state.tables) {
      if (!Number.isInteger(table.teaAtCourse)||!within(table.teaAtCourse,0,table.served)) delete table.teaAtCourse;
      if (table.status==='waiting'&&!state.jobs.some(j=>j.table===table.id&&j.stage!=='served'&&j.stage!=='waste')) table.status='left';
      const recipe=state.recipes.find(r=>r.id===table.signature);
      if (recipe?.signature) table.premium=signaturePremium(recipe.signature.score);
      else {
        delete table.signature;
        delete table.premium;
      }
      if (hadEncounter||state.day<2||table.number<2||table.banquet||table.visit||table.critic||table.signature||
        !Object.hasOwn(ENCOUNTERS,table.encounter)) delete table.encounter;
      if (table.encounter) hadEncounter=true;
      if (!table.encounter||table.status!=='paid'||table.encounterMet!==true||
        (table.encounter==='forager'&&!Object.hasOwn(GOODS,table.encounterGift))) delete table.encounterMet;
      if (!table.encounterMet||table.encounter!=='forager') delete table.encounterGift;
      if (table.status!=='paid'||!Number.isInteger(table.streakTip)||!within(table.streakTip,12,25)) delete table.streakTip;
    }
    const numericJobFields=['fresh','cut','fire','scorch','heldAt','until','passUntil','cookUntil'];
    state.jobs=state.jobs.map(j=>{
      const job={...j};
      for (const field of numericJobFields) if (field in job&&!Number.isFinite(job[field])) delete job[field];
      if(job.result&&!Number.isFinite(job.result.score)) delete job.result;
      if (job.toss&&(!['early','clean','late'].includes(job.toss.timing)||!within(job.toss.boost,0,40))) delete job.toss;
      if (job.master!==true) delete job.master;
      if (job.sparked!==true||!job.toss?.boost) delete job.sparked;
      if (job.cuts!==undefined) {
        if (Array.isArray(job.cuts)) job.cuts=job.cuts.filter(score=>within(score,0,100));
        else delete job.cuts;
      }
      const method=METHODS[state.recipes.find(recipe=>recipe.id===job.recipe).method];
      if (job.stage==='prep'&&job.until===undefined) {
        const completed=Array.isArray(job.cuts)?Math.min(1,job.cuts.length/method.chops):0;
        job.until=round(state.elapsed+prepSeconds(job.helper)*(1-completed),8);
      }
      if (job.stage==='cook'&&job.cookUntil===undefined) {
        job.cookUntil=round(state.elapsed+Math.max(0,method.ideal-job.dose),8);
      }
      if (job.stage==='cook'&&job.manual&&(!Number.isFinite(job.rescueAt)||!Number.isFinite(job.fireDeadline))) armFire(job,method,state.elapsed);
      return job;
    });
  }
  if (state.tables.some(table=>table.id===old.priorityTable&&table.status==='waiting')) state.priorityTable=old.priorityTable;
  if (state.banquet?.status==='seated'&&!state.tables.some(t=>t.banquet&&t.status==='waiting')) state.banquet.status='failed';
  state.seq=Math.max(base.seq,finite(old.seq),...[...state.jobs,...state.tables,...state.recipes].map(item=>Number(item.id.match(/\d+$/)?.[0])||0));
  return state;
}

export function loadProgress(storage) {
  try {
    for (const key of [SAVE_KEY,...LEGACY_KEYS]) {
      const raw=storage.getItem(key);
      if (!raw) continue;
      let parsed;
      try { parsed=JSON.parse(raw); } catch { continue; }
      if (parsed?.version>VERSION) return {state:createGame(),blocked:true};
      const state=hydrateSave(parsed);
      if (state) return {state,blocked:false};
    }
    return {state:createGame(),blocked:false};
  } catch {
    return {state:createGame(),blocked:true};
  }
}

export function saveProgress(storage,state) {
  try {
    storage.setItem(SAVE_KEY,JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
