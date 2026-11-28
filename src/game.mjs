import { BANQUETS, DUEL, EXPANSION, GOODS, GUESTS, METHODS, PACES, RECIPES, REGIONS, RIVALS, SEASONINGS, STAFF, STAFF_ROLES } from './data.mjs';
import { banquetOutcome, banquetStock, checkBanquet, coronationProgress, coronationUnlocked, defenseCost, duelBrief } from './banquets.mjs';
import { affinity, clamp, cleanRecipe, flavor, freshness, kitchenGrade, mean, needs, passSeconds,
  integrateFire, plateHeat, prepSeconds, quality, roll, round, SEQUENCES, seasonFor, seasonSupply, signaturePremium, stoveStatus, withdraw } from './model.mjs';
import { ENCOUNTERS, MENU_SECONDS, encounterFor, encounterGift, encounterRewardText, neighboringTables, salesAppeal } from './service-events.mjs';
import { armFire, beginManual, chop, finishFire, intervene, moment } from './craft.mjs';
import { INSPECTION_LIMIT, basketClue, basketQuality, haggle } from './market-rules.mjs';
import { advanceContest, competitionRecipe, judgeContest, judgeCraft, rivalContest } from './duel-craft.mjs';

export const VERSION = 9;
export const OPENING_PATIENCE = 12;
export const SERVICE_END = 157;
export const MASTER_COOLDOWN = 30;
export const FOCUS_SECONDS = 7;
export const RUSH_COOLDOWN = 5;
export const TEA_SECONDS = 18;
export const SPEEDS = [1,2,4];
const BASE_COST = 38;
const newLedger = () => ({ sales:0,tips:0,purchases:0,wages:0,rent:0,defense:0,hiring:0,experiments:0,losses:0,foodCost:0,spoiled:0,served:0,walkouts:0,tables:0,premiums:0,construction:0,banquetSales:0,banquetTips:0,duelStake:0,duelPrize:0 });
const GOLD_ARRIVAL = 151;
const SIGNATURE_ARRIVAL = 154;

export function rivalFor(day,duelStart=DUEL.firstDay) {
  if (day < 2) return null;
  if (day>=duelStart) {
    const cycle=(day-duelStart)%(RIVALS.length+1);
    return cycle===0?DUEL:RIVALS[cycle-1];
  }
  return RIVALS[(day-2)%RIVALS.length];
}
export const rivalClosed = state => state.day<=state.rivalQuietUntil&&state.day>state.rivalQuietUntil-DUEL.closedDays;
export const rivalToday = state => rivalClosed(state)?null:rivalFor(state.day,state.duelStart);
export function marketFor(day, seed) {
  return Object.fromEntries(Object.entries(GOODS).map(([good,item]) => {
    const {qty,price}=seasonSupply(item,day);
    const opening=round(qty*price*(.83+roll(seed,day+good+'price')*.23));
    return [good,{good,qty,opening,rival:opening+round(4+roll(seed,day+good+'bid')*qty*3),fresh:94+round(roll(seed,day+good+'fresh')*6),status:'open',bid:0,retail:0}];
  }));
}

function book(state, key, amount) {
  state.ledger[key] += amount;
  state.cash += (['sales','tips','duelPrize'].includes(key) ? amount : -amount);
}
function reputation(state, amount) {
  state.rep = round(clamp(state.rep+amount,0,100),1);
}
function note(state, text, kind='info') {
  state.notes.unshift({day:state.day,text,kind});
  state.notes.length = Math.min(30,state.notes.length);
}
function addLot(state, good, qty, initial, cost, decay=1) {
  state.stock.push({good,qty,initial,cost,day:state.day,...(decay!==1?{decay}:{})});
}
export function createGame(seed=63829) {
  const state = {
    version:VERSION,seed,day:1,phase:'morning',cash:680,rep:36,gold:false,won:false,pace:'normal',rotation:'fifo',seq:20,
    recipes:RECIPES.map(recipe => ({...recipe,enabled:!!recipe.enabled})), stock:[],
    market:marketFor(1,seed),staff:[],rivalChoice:'',basketChecks:0,rivalDebt:0,trial:null,duel:null,duelStart:DUEL.firstDay,rivalQuietUntil:0,
    elapsed:0,closing:false,arrivals:0,signatureAttempted:false,tables:[],jobs:[],history:[],
    speed:1,masterAt:0,focusUntil:0,rushAt:0,priorityTable:null,streak:0,
    expanded:false,standing:0,banquet:null,royalPerfectDay:null,crownedDay:null,
    ledger:newLedger(),notes:[],inspections:0,
  };
  const initialLots = { chicken:9,greens:12,pork:5,tofu:5,fish:3,mushroom:1 };
  for (const [good,qty] of Object.entries(initialLots)) addLot(state,good,qty,97,GOODS[good].price);
  note(state,'城南开市。鱼栏头档已挂出今日竞价牌。');
  note(state,'接下了城南这间有两口灶的老铺面。今日头一回开堂。');
  return state;
}

export function offer(state, key) {
  if (!Object.hasOwn(GOODS,key)) return null;
  const lot = state.market[key];
  if (!lot) return null;
  const blocked = rivalToday(state)?.type === 'quota' && state.rivalChoice !== 'contract';
  let {qty,rival} = lot;
  if (blocked && key==='fish') { qty=Math.max(2,qty-3); rival+=17; }
  if (state.rivalChoice === 'switch' && key==='mushroom') qty+=4;
  const opening = Math.ceil(lot.opening / lot.qty * qty * (rivalClosed(state)?1-DUEL.bidDiscount:1));
  const normalBenchmark = Math.ceil(rival / lot.qty * qty);
  const baseBenchmark=rivalClosed(state)?Math.floor(normalBenchmark*(1-DUEL.bidDiscount)):normalBenchmark;
  const benchmark=Math.max(1,baseBenchmark-Math.min(22,Math.floor(state.rivalDebt/4)));
  const supply=seasonSupply(GOODS[key],state.day);
  const retailPrice=Math.ceil(GOODS[key].price*1.5)*(GOODS[key].term&&!supply.inSeason?3:1);
  const retailLimit=blocked&&key==='fish'?2:supply.retailLimit;
  return { ...lot, qty, opening, benchmark, ...lot.settled, retailPrice, retailRemaining:Math.max(0,retailLimit-lot.retail), unitPrice:supply.price };
}

function canUseStaff(state, role) {
  return state.staff.find(member => member.role===role);
}
function activeAt(state, stage, station) {
  return state.jobs.find(job => job.stage === stage && (station === undefined || job.station === station));
}
export const orderTable = (state, job) => state.tables.find(table => table.id===job.table);
export const recipeFor = (state, job) => state.recipes.find(recipe => recipe.id===job.recipe);
export const canPlate = (state, job) => !state.jobs.some(other => other.table===job.table && (other.sequence??other.course)<(job.sequence??job.course) && other.stage!=='served');
export const stoveCount = state => state.expanded?3:2;
export const canExpand = state => state.phase==='morning'&&!state.expanded&&state.cash>=EXPANSION.cash&&state.rep>=EXPANSION.reputation;
export const houseName = state => state.expanded?'望江名楼':'城南老铺';
export const tableName = table => table.banquet?'听雨轩':'第 '+table.number+' 桌';
export const costOf = (recipe,day=1) => seasonSupply(GOODS[recipe.main],day).price+seasonSupply(GOODS[recipe.side],day).price+SEASONINGS[recipe.season].cost;
export const netCash = ledger => ledger.sales+ledger.tips-ledger.purchases-ledger.wages-ledger.rent-ledger.defense-ledger.hiring-ledger.experiments-ledger.losses-(ledger.construction??0)+(ledger.duelPrize??0)-(ledger.duelStake??0);

export const signatureRecipes = state => state.recipes.filter(r=>r.signature)
  .toSorted((a,b)=>b.signature.score-a.signature.score);

function signaturePending(state) {
  return !state.signatureAttempted && state.recipes.some(r=>r.enabled&&r.signature);
}

const walkInArrivals = state => state.arrivals-(state.tables.some(t=>t.signature)?1:0);

export function nextArrival(state) {
  if (state.phase!=='service') return null;
  const privateArrival=state.banquet?.status==='reserved'?BANQUETS[state.banquet.type].at:Infinity;
  const waves=PACES[state.pace].waves;
  let walkIn=Infinity;
  if (!state.closing) {
    if (state.arrivals===0) walkIn=0;
    else if (state.arrivals<=waves.length) walkIn=waves[state.arrivals-1];
    else if (state.gold&&walkInArrivals(state)===waves.length+1) walkIn=GOLD_ARRIVAL;
    else if (signaturePending(state)) walkIn=SIGNATURE_ARRIVAL;
  }
  const arrival=Math.min(walkIn,privateArrival);
  return Number.isFinite(arrival)?arrival:null;
}

const courseOrder = job => job.sequence??job.course;

function newTable(state, index, booking=false) {
  const guestKeys = Object.keys(GUESTS);
  const visit = !booking && state.day>=4 && (state.day-4)%3===0 && index===1;
  const critic = !booking && rivalToday(state)?.type==='critic' && index===2;
  const guest = booking || visit || critic ? 'gourmet' : (state.day===1 && index===0 ? 'office' : guestKeys[Math.floor(roll(state.seed,state.day+'guest'+index)*3)]);
  const party = GUESTS[guest];
  const candidates = state.recipes.filter(recipe => recipe.enabled && REGIONS[recipe.region].unlock<=state.day);
  const unreserved=banquetStock(state);
  const selections = [];
  let total = 0;
  const hasStock = recipe => Object.entries(needs(recipe)).every(([good,n])=>unreserved[good]>=n);
  const reserve = recipe => {
    selections.push(recipe);
    total+=recipe.price;
    for (const [good,qty] of Object.entries(needs(recipe))) unreserved[good]-=qty;
  };
  const signature=booking?signatureRecipes(state).find(recipe=>recipe.enabled&&hasStock(recipe)):null;
  if (booking&&!signature) {
    note(state,'贵客慕名来订席，招牌菜原料告罄，今日未能接帖。','warn');
    return;
  }
  if (signature) reserve(signature);
  const courses = index===0 ? [1,2,0] : (PACES[state.pace].banquet || visit || critic || booking ? [0,1,2] : (index%2===0 ? [1,2,0] : [0,2,1]));
  const limit = PACES[state.pace].banquet || visit || critic || booking ? 3 : 2;
  const budget=booking?320:visit||critic?200:party.budget;
  for (const course of courses) {
    if (selections.length>=limit) break;
    if (signature?.course===course) continue;
    const eligible = candidates.filter(recipe => recipe.course===course && total+recipe.price<=budget && hasStock(recipe));
    const appeal=recipe=>affinity(flavor(recipe,{day:state.day}),guest)-recipe.price*.16;
    const ranked=eligible.toSorted((a,b)=>appeal(b)-appeal(a));
    if (!ranked.length) continue;
    reserve(ranked[0]);
  }
  if (!selections.length) {
    note(state,'一桌'+party.name+'问过菜价与余量，转身去了别家。','warn');
    return;
  }
  const tableCount = state.tables.filter(table=>table.status==='waiting').length;
  const pressure = state.rep>=65 ? 3 : 0;
  const openingBuffer=state.day===1&&state.tables.length<2?OPENING_PATIENCE:0;
  const ordinaryWave=index<=PACES[state.pace].waves.length&&!visit&&!critic&&!booking;
  const encounter=ordinaryWave?encounterFor(state,index):null;
  const patienceCost=ENCOUNTERS[encounter]?.patienceCost??0;
  const patience = Math.max(27,party.patience-tableCount*3-pressure+(state.pace==='quiet'?8:0)+(visit||booking?9:0)-(critic?15:0)+(critic&&state.rivalChoice==='reserve'?24:0)-patienceCost)+openingBuffer;
  const premium=signature?signaturePremium(signature.signature.score):0;
  total+=premium;
  if (booking) state.arrivals++;
  const table = { id:'t'+(++state.seq),number:state.arrivals, guest, visit, critic, patience, deadline:state.elapsed+patience, status:'waiting', total, scores:[], served:0 };
  if (ordinaryWave) table.menuUntil=moment(state.elapsed,MENU_SECONDS);
  if (encounter) table.encounter=encounter;
  if (signature) Object.assign(table,{signature:signature.id,premium});
  state.tables.push(table);
  for (const recipe of selections.toSorted((a,b)=>a.course-b.course)) {
    state.jobs.push({ id:'j'+(++state.seq), table:table.id, recipe:recipe.id, course:recipe.course, stage:'raw' });
  }
  note(state,signature?'贵客为「'+signature.name+'」慕名包桌，席金 '+premium+' 元。':
    (encounter?ENCOUNTERS[encounter].name+' · ':'')+'第 '+table.number+' 桌入座，'+(ordinaryWave?'正在看菜牌。':'已点 '+selections.length+' 道菜。'),signature?'good':'service');
}

const stockEnough=(stock,recipe)=>Object.entries(needs(recipe)).every(([good,count])=>stock[good]>=count);
export const readingMenu=(state,table)=>table?.status==='waiting'&&state.elapsed<table.menuUntil;

function appendOrder(state,table,recipe) {
  const earlier=state.jobs.filter(job=>job.table===table.id);
  const sequence=Math.max(-1,...earlier.map(courseOrder))+1;
  state.jobs.push({id:'j'+(++state.seq),table:table.id,recipe:recipe.id,course:recipe.course,sequence,stage:'raw'});
  table.total+=recipe.price;
}

function spreadPraise(state,source,recipe) {
  const neighbor=neighboringTables(state,source).find(table=>!table.added&&GUESTS[table.guest].budget+35>=table.total+recipe.price&&
    salesAppeal(recipe,table,state.day)>=59&&!state.jobs.some(job=>job.table===table.id&&job.recipe===recipe.id));
  if (!neighbor||!recipe.enabled||!stockEnough(banquetStock(state),recipe)) return;
  appendOrder(state,neighbor,recipe);
  neighbor.added=true;
  neighbor.worthTip=(neighbor.worthTip??0)+.09;
  neighbor.deadline=moment(neighbor.deadline,8);
  note(state,tableName(neighbor)+'闻香加点「'+recipe.name+'」，结席另给赏钱。','good');
}

function spreadComplaint(state,source) {
  for (const table of neighboringTables(state,source)) {
    table.concern=true;
    table.deadline=moment(table.deadline,-7);
  }
  if (neighboringTables(state,source).length) note(state,'邻桌听见抱怨，耐心各减 7 秒。可奉赠碟或免单止住议论。','warn');
}

function seatBanquet(state) {
  const booking=state.banquet, contract=BANQUETS[booking.type];
  const checked=checkBanquet(state,booking.type,booking.menu);
  if (checked.error) {
    booking.status='failed';
    reputation(state,-8);
    state.standing=Math.max(0,state.standing-2);
    note(state,'听雨轩失约。'+checked.error,'warn');
    return;
  }
  const table={id:'t'+(++state.seq),number:0,banquet:booking.type,guest:'gourmet',patience:contract.patience,
    deadline:state.elapsed+contract.patience,status:'waiting',total:booking.total,scores:[],served:0,intervals:[]};
  state.tables.push(table);
  checked.recipes.forEach((recipe,sequence)=>{
    state.jobs.push({id:'j'+(++state.seq),table:table.id,recipe:recipe.id,course:recipe.course,sequence,stage:'raw'});
  });
  booking.status='seated';
  note(state,'听雨轩开席 · '+contract.name+'。按宴签顺序连环传菜。','service');
}

function loseTable(state, table, reason) {
  table.status = 'left';
  state.streak=0;
  for (const job of state.jobs.filter(job=>job.table===table.id && job.stage!=='served')) job.stage='waste';
  state.ledger.walkouts++;
  if (table.banquet) {
    state.banquet.status='failed';
    reputation(state,-8);
    state.standing=Math.max(0,state.standing-2);
    note(state,'听雨轩'+reason+'，'+BANQUETS[table.banquet].name+'散席。','warn');
    return;
  }
  reputation(state,table.critic&&state.rivalChoice!=='audit'?-8:-4);
  const refund = table.served ? Math.ceil(table.total*.12) : 0;
  if (refund) book(state,'losses',refund);
  note(state,'第 '+table.number+' 桌'+reason+'，摔筷离席。','warn');
  if (table.visit) {
    state.inspections++;
    note(state,'离席者留下评鉴帖。今日暗访失利。','warn');
  }
}

function serviceRewards(state,table,average) {
  if (state.streak>=3&&average>=78) {
    table.streakTip=Math.min(25,state.streak*4);
    book(state,'tips',table.streakTip);
    note(state,tableName(table)+' · 堂口旺火赏钱 ¥'+table.streakTip+'。','good');
  }
  const encounter=ENCOUNTERS[table.encounter];
  if (!encounter||(table.encounter==='connoisseur'?Math.max(...table.scores)<86:average<78)) return;
  table.encounterMet=true;
  if (table.encounter==='forager') {
    table.encounterGift=encounterGift(state);
    addLot(state,table.encounterGift,1,98,0);
  } else {
    book(state,'tips',encounter.pay);
    reputation(state,encounter.rep);
  }
  note(state,'奇遇达成 · '+encounterRewardText(table)+'。','good');
}

function serve(state,job,plate) {
  const table = orderTable(state,job);
  if (!canPlate(state,job)) {
    loseTable(state,table,'见上菜次序错乱');
    return;
  }
  const recipe = recipeFor(state,job);
  const contract=table.banquet?BANQUETS[table.banquet]:null;
  const {fire}=plateHeat(job,state.elapsed);
  const result = quality(recipe,{day:state.day,freshness:job.fresh,cut:job.cut,fire,plate,wokBonus:job.master?12:job.toss?.boost??0},table.guest);
  if (contract?.perfection) result.fire=fire;
  if (job.fireFault==='生腥'||job.scorch>=48||job.fire<=58&&job.fireFault==='焦苦') Object.assign(result,{score:Math.min(result.score,56),grade:'凡品'});
  job.stage='served';
  job.result=result;
  table.scores.push(result.score);
  if (result.score>=83) state.streak=Math.min(Number.MAX_SAFE_INTEGER,state.streak+1);
  else if (result.score<69) state.streak=0;
  table.served++;
  state.ledger.served++;
  note(state,recipe.name+'出了'+tableName(table)+' · '+result.grade+' '+result.score+' 分。','service');
  if (result.score<57) {
    loseTable(state,table,'嫌'+(job.fireFault?'菜有'+job.fireFault+'味':'菜不入味'));
    if (job.fireFault) spreadComplaint(state,table);
    return;
  }
  if (result.score>=92||state.streak>=3&&state.streak%3===0) spreadPraise(state,table,recipe);
  if (contract) {
    if (table.lastDishAt!==undefined) table.intervals.push(state.elapsed-table.lastDishAt);
    table.lastDishAt=state.elapsed;
  }
  if (state.jobs.some(other=>other.table===table.id && other.stage!=='served')) {
    table.deadline = state.elapsed+(contract?.gap??table.patience*.74);
    return;
  }
  table.status='paid';
  const score = mean(table.scores);
  book(state,'sales',table.total);
  state.ledger.tables++;
  serviceRewards(state,table,score);
  if (contract) {
    const fires=contract.perfection?state.jobs.filter(dish=>dish.table===table.id).map(dish=>dish.result?.fire):[];
    const outcome=banquetOutcome(table,contract,state.standing,fires);
    table.satisfaction=outcome.score;
    state.banquet.status='paid';
    state.ledger.banquetSales+=table.total;
    state.ledger.banquetTips+=outcome.tip;
    if (outcome.tip) book(state,'tips',outcome.tip);
    state.standing+=outcome.standing;
    reputation(state,outcome.standing?Math.min(5,outcome.standing):0);
    if (outcome.perfect) {
      state.royalPerfectDay??=state.day;
      note(state,'钦差与评委判定御宴完美结席，御前斗菜已通过。','good');
    } else if (contract.perfection) {
      note(state,'钦差御宴已结席，成色、火候或续菜间隔未尽合御前标准。','warn');
    }
    note(state,'听雨轩结席 · 满意度 '+outcome.score+' · 赏钱 ¥'+outcome.tip+' · 官绅声望 +'+outcome.standing+'。','good');
    return;
  }
  state.ledger.premiums+=table.premium??0;
  const extras=(score>=88?.12:0)+(table.worthTip??0);
  if (extras) book(state,'tips',round(table.total*extras));
  reputation(state,score>=91 ? 4 : score>=81 ? 2 : score>=69 ? 1 : -.5);
  if (table.critic) note(state,'那桌挑刺的食客结了账，丰泰楼无话可说。','good');
  if (table.visit) {
    state.inspections++;
    if (score>=87 && Math.min(...table.scores)>=80) {
      state.gold=true;
      reputation(state,10);
      note(state,'暗访评委亮明来历。酒楼获授「金字招牌」！','good');
    } else note(state,'评鉴帖送到柜上。评委要求全席平均 87 分、单菜至少 80 分。','warn');
  }
}

const due = (state,at) => at<=state.elapsed;
const grade = (state,job,station) => kitchenGrade(state.seed,state.day,job,station);
const stoveHelper = (state,job,station) => {
  const expert=state.staff.find(m=>m.key==='zhou'&&['stove-one','stove','stove-three'].includes(m.role));
  if (!expert) return null;
  return ['stove-one','stove','stove-three'][station]===expert.role||(job.table===state.priorityTable&&orderTable(state,job)?.banquet==='royal')?expert.key:null;
};

function automaticJobs(state,dt) {
  for (const job of state.jobs) {
    if (job.stage==='prep'&&due(state,job.until)) {
      let cut=grade(state,job,'prep');
      if (job.cuts?.length) {
        const count=METHODS[recipeFor(state,job).method].chops;
        const recorded=job.cuts.slice(0,count);
        cut=round((recorded.reduce((sum,score)=>sum+score,0)+cut*(count-recorded.length))/count);
      }
      Object.assign(job,{stage:'ready',cut});
    }
    if (job.stage==='cook') {
      const recipe=recipeFor(state,job),method=METHODS[recipe.method];
      Object.assign(job,integrateFire(job,dt,method));
      if (job.manual&&due(state,job.rescueAt)) {
        finishFire(job,recipe,state.elapsed,false,true);
        note(state,recipe.name+'险些干烧，帮厨强撤 · '+job.fire+' 火候。','warn');
      } else if (!job.manual&&due(state,job.cookUntil)) {
        job.helper=stoveHelper(state,job,job.station)??job.helper;
        Object.assign(job,{stage:'plate',heldAt:state.elapsed,fire:grade(state,job,'cook')});
      }
    }
    if (job.stage==='plate'&&job.passUntil&&due(state,job.passUntil)) {
      serve(state,job,grade(state,job,'pass'));
    }
  }
}

function queue(state,stage) {
  return state.jobs.filter(job=>job.stage===stage&&orderTable(state,job)?.status==='waiting'&&!readingMenu(state,orderTable(state,job)))
    .sort((a,b)=>{
      const at=orderTable(state,a),bt=orderTable(state,b);
      return Number(b.table===state.priorityTable)-Number(a.table===state.priorityTable)
        ||Number(!!bt.banquet)-Number(!!at.banquet)||at.deadline-bt.deadline||courseOrder(a)-courseOrder(b);
    });
}

// Hold back short dishes so their turn at the pass follows the previous course while still hot.
function startWindow(state,job,passTime) {
  let ready=state.elapsed;
  for (const prev of state.jobs.filter(other=>other.table===job.table&&other.stage!=='served'&&courseOrder(other)<courseOrder(job))
    .sort((a,b)=>courseOrder(a)-courseOrder(b))) {
    if (prev.stage==='cook') ready=moment(Math.max(ready,prev.cookUntil),passTime);
    else if (prev.stage==='plate') ready=prev.passUntil??moment(ready,passTime);
    else return Infinity;
  }
  return moment(ready,-METHODS[recipeFor(state,job).method].ideal);
}

function dispatchKitchen(state) {
  const passer=canUseStaff(state,'pass')?.key??null;
  const passTime=passSeconds(passer);
  if (!state.jobs.some(job=>job.stage==='plate'&&job.passUntil)) {
    const ready=queue(state,'plate').find(job=>canPlate(state,job));
    if (ready) Object.assign(ready,{passer,passUntil:moment(state.elapsed,passTime)});
  }
  if (!activeAt(state,'prep')) {
    for (const job of queue(state,'raw')) {
      if (orderTable(state,job).status!=='waiting') continue;
      const recipe=recipeFor(state,job);
      const supply=withdraw(state.stock,recipe,state.day,state.elapsed,state.rotation);
      if (!supply) {
        loseTable(state,orderTable(state,job),'后厨缺料');
        continue;
      }
      const helper=canUseStaff(state,'prep')?.key??null;
      const duration=prepSeconds(helper)*(state.rivalChoice==='train'?.8:1)*(job.table===state.priorityTable?.8:1);
      Object.assign(job,{stage:'prep',fresh:supply.freshness,at:state.elapsed,until:moment(state.elapsed,duration),helper});
      const cost=SEASONINGS[recipe.season].cost;
      state.stock=supply.lots;
      book(state,'losses',cost);
      state.ledger.foodCost+=supply.cost+cost;
      break;
    }
  }
  const stationsByRole=['stove-one','stove','stove-three'];
  const stationed=stationsByRole.findIndex(role=>canUseStaff(state,role));
  const stationOrder=[0,1,2].sort((a,b)=>Number(b===stationed)-Number(a===stationed));
  const stations=stationOrder.filter(station=>station<stoveCount(state)&&!activeAt(state,'cook',station));
  for (const station of stations) {
    const job=queue(state,'ready').find(item=>due(state,startWindow(state,item,passTime)));
    if (!job) break;
    const method=METHODS[recipeFor(state,job).method];
    const helper=stoveHelper(state,job,station);
    const timing=roll(state.seed,`${state.day}:${job.id}:hands`);
    const dose=helper?method.ideal:timing<.16?method.min*.94:timing>.87?method.max+.2:method.ideal*(.95+timing*.1);
    Object.assign(job,{stage:'cook',station,helper,heat:method.heat,dose:0,scorch:0,cookUntil:moment(state.elapsed,dose)});
  }
}

function runService(state,end) {
  advanceTick(state,0);
  while (state.phase==='service'&&state.elapsed<end) {
    const times=[end,nextArrival(state)??Infinity,SERVICE_END];
    for (const table of state.tables) if (table.status==='waiting') times.push(table.deadline,table.menuUntil);
    for (const job of state.jobs) {
      if (job.stage==='prep') times.push(job.until);
      if (job.stage==='cook') times.push(job.manual?job.rescueAt:job.cookUntil);
      if (job.stage==='plate'&&job.passUntil) times.push(job.passUntil);
    }
    if (state.jobs.filter(job=>job.stage==='cook').length<stoveCount(state)) {
      const passTime=passSeconds(canUseStaff(state,'pass')?.key);
      for (const job of queue(state,'ready')) times.push(startWindow(state,job,passTime));
    }
    const next=Math.min(...times.filter(at=>Number.isFinite(at)&&at>state.elapsed));
    advanceTick(state,next-state.elapsed);
  }
}

function declineDuel(state) {
  state.duel={status:'declined'};
  reputation(state,-DUEL.declinedPenalty);
  note(state,'婉拒丰泰楼斗菜战帖，酒楼声望 −'+DUEL.declinedPenalty+'。');
}

function settleDuel(state) {
  const {player:home,rival:opponent}=state.duel;
  const player=home.result.score;
  const rival=opponent.result.score;
  const won=player>rival;
  state.duel={status:won?'won':'lost',player,rival,home,opponent};
  if (won) {
    book(state,'duelPrize',DUEL.prize);
    reputation(state,DUEL.reputation);
    state.rivalQuietUntil=state.day+DUEL.closedDays;
    if (!state.recipes.some(recipe=>recipe.id==='duel-secret')) {
      state.recipes.push({...opponent.recipe,id:'duel-secret',name:'丰泰秘制'+GOODS[opponent.recipe.main].name,enabled:false});
      note(state,'丰泰总厨赠了一纸秘方，已收入菜牌。','good');
    } else {
      addLot(state,opponent.recipe.main,3,100,0,.8);
      note(state,'评委签发独家供货契，赠上等'+GOODS[opponent.recipe.main].name+'三份。','good');
    }
  }
  const result=won?'夺得彩头 ¥'+DUEL.prize+'。丰泰楼闭门整顿两日。':'丰泰楼守住榜首，押金已结。';
  note(state,'斗菜揭榜 · 本楼 '+player+' 对 '+rival+'。'+result,won?'good':'warn');
  closeBooks(state);
}

function closeBooks(state) {
  state.phase='night';
  state.closing=false;
  book(state,'wages',state.staff.reduce((n,m)=>n+STAFF[m.key].salary,0));
  book(state,'rent',BASE_COST+(state.expanded?EXPANSION.upkeep:0));
  state.won ||= state.gold && state.cash>=1500 && state.rep>=78;
  state.history.unshift({day:state.day,net:netCash(state.ledger),cash:state.cash,rep:state.rep,...state.ledger});
  state.history.length=Math.min(state.history.length,30);
  note(state,'收市结账。今日现金流 ¥'+netCash(state.ledger)+'，结账 '+state.ledger.tables+' 桌。','good');
}

function settle(state) {
  if (state.duel?.status!=='accepted') return closeBooks(state);
  const brief=duelBrief(state.day);
  state.phase='duel';
  state.duel={status:'playing',brief,elapsed:0,player:null,rival:rivalContest(brief,state)};
  note(state,'城南斗菜台已清场。同题 · '+brief.title+'。','service');
}

function finishTrial(state,forced=false) {
  const {recipe,job,guest,elapsed}=state.trial;
  finishFire(job,recipe,elapsed,false,forced);
  const sample=judgeCraft(recipe,job,state.day,guest);
  if (sample.score>=57) {
    if (signaturePremium(sample.score)) recipe.signature={day:state.day,score:sample.score,profile:sample.profile,guest};
    state.recipes.push(recipe);
  }
  state.trial=null;
  note(state,recipe.name+'盲试 · '+sample.grade+' '+sample.score+' 分。',sample.score>=83?'good':'info');
  return {recipe,sample,guest};
}

function advanceTick(state,dt) {
  state.elapsed=moment(state.elapsed,dt);
  for (const table of state.tables) {
    if (table.status==='waiting' && state.elapsed>=table.deadline) loseTable(state,table,'等菜过久');
  }
  automaticJobs(state,dt);
  if (state.banquet?.status==='reserved'&&state.elapsed>=BANQUETS[state.banquet.type].at) seatBanquet(state);
  const waves=PACES[state.pace].waves;
  while (!state.closing && state.arrivals<=waves.length && state.elapsed>=(state.arrivals ? waves[state.arrivals-1] : 0)) {
    state.arrivals++;
    newTable(state,state.arrivals-1);
  }
  if (state.gold && !state.closing && walkInArrivals(state)===waves.length+1 && state.elapsed>=GOLD_ARRIVAL) {
    state.arrivals++;
    newTable(state,waves.length+1);
  }
  if (!state.closing && signaturePending(state) && state.elapsed>=SIGNATURE_ARRIVAL) {
    state.signatureAttempted=true;
    newTable(state,state.arrivals,true);
  }
  if (!state.tables.some(table=>table.id===state.priorityTable&&table.status==='waiting')) state.priorityTable=null;
  dispatchKitchen(state);
  if ((state.closing || state.elapsed>=SERVICE_END) && state.banquet?.status!=='reserved' && state.tables.every(table=>table.status!=='waiting')) settle(state);
}

function nextDay(state) {
  const previousTerm=seasonFor(state.day).key;
  state.day++;
  state.phase='morning';
  state.elapsed=0;
  Object.assign(state,{masterAt:0,focusUntil:0,rushAt:0,priorityTable:null,streak:0,basketChecks:0,trial:null});
  state.arrivals=0;
  state.signatureAttempted=false;
  state.banquet=null;
  state.duel=null;
  state.tables=[];
  state.jobs=[];
  state.ledger=newLedger();
  state.market=marketFor(state.day,state.seed);
  state.rivalDebt=Math.floor(state.rivalDebt/2);
  state.rivalChoice='';
  const expired=state.stock.filter(lot=>!freshness(lot,state.day));
  state.stock=state.stock.filter(lot=>freshness(lot,state.day));
  state.ledger.spoiled=expired.reduce((n,lot)=>n+lot.qty,0);
  if (state.ledger.spoiled) note(state,'晨点库存，报废 '+state.ledger.spoiled+' 份过期食材。','warn');
  const term=seasonFor(state.day);
  if (term.key!==previousTerm) note(state,'时值'+term.name+' · '+term.hint+'。旬味价目已换。','good');
  const rival=rivalToday(state);
  if (rival) note(state,rival.text,'warn');
  if (rivalClosed(state)) note(state,'丰泰楼闭门整顿，早市同行底价下调 15%。','good');
  const unlocked=Object.keys(REGIONS).filter(key=>REGIONS[key].unlock===state.day);
  if (unlocked.length) note(state,'解锁 '+unlocked.join('、')+' 菜谱与研发。','good');
}

const unchanged=(state,message)=>({state,message});
export function transition(previous, action) {
  const state=structuredClone(previous);
  const morning=state.phase==='morning', service=state.phase==='service';
  const {type,key,id}=action;
  const fail = message => unchanged(previous,message);
  let sound, message, tasting;
  switch (type) {
    case 'tick':
    case 'fast-forward': {
      if (type==='tick'&&Number.isFinite(action.dt)&&action.dt>0) {
        if (state.phase==='duel'&&state.duel?.player) {
          advanceContest(state.duel,action.dt,state.day);
          if (state.duel.player.result&&state.duel.rival.result) { settleDuel(state); sound='bell'; }
          break;
        }
        if (morning&&state.trial) {
          const {job,recipe}=state.trial;
          const end=Math.min(job.rescueAt,moment(state.trial.elapsed,action.dt));
          Object.assign(job,integrateFire(job,end-state.trial.elapsed,METHODS[recipe.method]));
          state.trial.elapsed=end;
          if (end>=job.rescueAt) { tasting=finishTrial(state,true); sound='dry-pan'; }
          break;
        }
      }
      if (!service) return unchanged(previous);
      if (type==='tick'&&(!Number.isFinite(action.dt)||action.dt<=0)) return unchanged(previous);
      const end=type==='fast-forward'?Infinity:moment(state.elapsed,Math.min(action.dt*state.speed,1200));
      runService(state,end);
      if (state.phase==='night'||(previous.banquet?.status==='reserved'&&state.banquet?.status==='seated')) sound='bell';
      break;
    }
    case 'market-inspect': {
      const lot=state.market[key];
      if (!morning||!Object.hasOwn(GOODS,key)||lot?.status!=='open'||lot.inspected||state.basketChecks>=INSPECTION_LIMIT) return fail('晨市单筐只验一次，每日可查三筐。');
      lot.inspected=true;
      state.basketChecks++;
      message=basketClue(key,basketQuality(state.seed,state.day,key,lot.fresh).grade);
      sound='inspect';
      break;
    }
    case 'bid':
    case 'bid-step': {
      const lot=offer(state,key), bid=round(Number(action.bid));
      const move=action.move??'raise';
      if (!morning || lot?.status!=='open') return fail('本档当前无法竞价。');
      const floor=lot.auction?lot.auction.rival+1:lot.opening;
      if (!['raise','cap','drop'].includes(move)||move==='drop'&&!lot.auction) return fail('请先出一手初价。');
      if (move!=='drop'&&(!Number.isFinite(bid)||bid<floor||bid>state.cash)) return fail('请输入至少 ¥'+floor+' 且在账房余额以内的报价。');
      const result=haggle(lot,bid,move,!rivalClosed(state));
      const entry=state.market[key];
      if (result.status==='open') {
        entry.auction=result;
        message='第 '+result.round+' 手 · 丰泰楼'+result.response+'，报 ¥'+result.rival+'。';
        sound='bid-call';
        break;
      }
      const won=result.status==='won';
      const basket=basketQuality(state.seed,state.day,key,lot.fresh);
      Object.assign(entry,{status:result.status,bid:result.bid,rounds:result.round,settled:{qty:lot.qty,opening:lot.opening,benchmark:lot.benchmark}});
      delete entry.auction;
      if (won) {
        book(state,'purchases',result.bid);
        addLot(state,key,lot.qty,basket.fresh,result.bid/lot.qty,basket.decay);
        if (basket.gift) addLot(state,key,basket.gift,basket.fresh,0,basket.decay);
        message='拍下 '+lot.qty+' 份'+GOODS[key].name+' · 入库鲜度 '+basket.fresh+'%。'+(basket.gift?'摊主另赠一份。':'');
      } else {
        const trap=move==='drop'&&lot.inspected&&basket.grade==='stale'&&result.bid>=lot.opening;
        if (trap) state.rivalDebt=Math.min(160,state.rivalDebt+Math.max(16,Math.ceil(result.bid*.35)));
        message=trap?'丰泰楼接下陈筐 · 此后几档跟价转弱。':'丰泰楼以 ¥'+result.bid+' 成交。';
      }
      note(state,message,won?'good':'warn');
      sound=won?'coin':'knock';
      break;
    }
    case 'retail': {
      const lot=offer(state,key),qty=Number(action.qty);
      if (!morning || !lot || !Number.isInteger(qty) || qty<1 || qty>lot.retailRemaining || lot.retailPrice*qty>state.cash) return fail('现货余量或银钱不足。');
      state.market[key].retail+=qty;
      book(state,'purchases',lot.retailPrice*qty);
      addLot(state,key,qty,89,lot.retailPrice);
      message='零买 '+qty+' 份'+GOODS[key].name+'。';
      sound='coin';
      break;
    }
    case 'defend': {
      const rival = rivalToday(state);
      const choice = rival?.actions?.find(item=>item[0]===key);
      if (!morning || !choice || state.rivalChoice) return fail('当前无法采取此对策。');
      const cost=defenseCost(choice[2],state.standing);
      if (state.cash<cost) return fail('账房银钱不足。');
      state.rivalChoice=key;
      book(state,'defense',cost);
      note(state,'应对丰泰楼 · '+choice[1]+'。','good');
      sound='coin';
      break;
    }
    case 'duel-accept':
    case 'duel-decline':
      if (!morning||rivalToday(state)?.type!=='duel'||state.duel) return fail('今日没有可回复的斗菜战帖。');
      if (type==='duel-accept') {
        if (state.cash<DUEL.stake) return fail('账房银钱不足以支付斗菜押金。');
        book(state,'duelStake',DUEL.stake);
        state.duel={status:'accepted'};
        note(state,'已押 ¥'+DUEL.stake+' 接下斗菜战帖，收市登上双灶斗菜台。','good');
        sound='coin';
      } else declineDuel(state);
      break;
    case 'hire':
      if (!morning || !Object.hasOwn(STAFF,key) || state.staff.some(m=>m.key===key) || state.cash<STAFF[key].hire) return fail('当前无法招募此人。');
      state.staff.push({key,role:'off'});
      book(state,'hiring',STAFF[key].hire);
      note(state,STAFF[key].name+'入了酒楼班底。','good');
      sound='coin';
      break;
    case 'assign': {
      const member=state.staff.find(m=>m.key===key);
      if (!morning || !member || !Object.hasOwn(STAFF_ROLES,action.role) || (action.role.startsWith('stove')&&!STAFF[key].auto)
        ||(action.role==='stove-three'&&!state.expanded)) return fail('晨间才能排班，副灶需掌灶厨师。');
      for (const m of state.staff) if (m.role===action.role) m.role='off';
      member.role=action.role;
      break;
    }
    case 'release':
      if (!morning || !state.staff.some(m=>m.key===key)) return fail('仅可在晨间结清班底。');
      if (state.cash<STAFF[key].salary) return fail('账房银钱不足以结清本日薪酬。');
      book(state,'wages',STAFF[key].salary);
      state.staff=state.staff.filter(m=>m.key!==key);
      note(state,'已结清本日薪酬，'+STAFF[key].name+'离店。');
      break;
    case 'pace':
      if (!morning || !Object.hasOwn(PACES,key)) return fail('只能在开堂前安排席位。');
      state.pace=key;
      break;
    case 'rotation':
      if (!morning || !['fifo','fresh'].includes(key)) return fail('清晨才能改变领料顺序。');
      state.rotation=key;
      break;
    case 'expand':
      if (!canExpand(state)) return fail('扩建须在清晨进行，账上需有 ¥1,800、酒楼声望至少 65，且尚未扩建。');
      state.expanded=true;
      book(state,'construction',EXPANSION.cost);
      message='望江名楼开张。听雨轩与三灶已启用。';
      note(state,message,'good');
      sound='bell';
      break;
    case 'book-banquet': {
      if (!morning||!state.expanded||state.banquet) return fail('听雨轩只在开堂前接一席宴请。');
      const checked=checkBanquet(state,key,action.menu);
      if (checked.error) return fail(checked.error);
      state.banquet={type:key,menu:[...action.menu],total:checked.total,status:'reserved'};
      message='已接'+BANQUETS[key].name+'请帖，所需食材留给听雨轩。';
      note(state,message,'good');
      sound='bell';
      break;
    }
    case 'cancel-banquet':
      if (!morning||state.banquet?.status!=='reserved') return fail('只有开堂前才能退回宴请。');
      note(state,'已退回听雨轩请帖，宴席备料重新入公用冷库。');
      state.banquet=null;
      break;
    case 'menu': {
      const recipe=state.recipes.find(r=>r.id===id);
      if (service || state.phase==='duel' || !recipe || REGIONS[recipe.region].unlock>state.day) return fail('该菜谱暂不可调整。');
      if (recipe.enabled&&state.banquet?.status==='reserved'&&state.banquet.menu.includes(id)) return fail('这道菜已订入听雨轩，退帖后才能撤牌。');
      recipe.enabled=!recipe.enabled;
      break;
    }
    case 'research': {
      if (!morning || state.cash<16||state.trial) return fail('试烹需 ¥16，且清晨一次只开一口小灶。');
      const recipe=cleanRecipe(action.recipe,state.day,'custom'+(state.seq+1));
      if (!recipe) return fail('请填写菜名、价目并选择已解锁的菜系。');
      if (state.banquet?.status==='reserved') {
        const stock=banquetStock(state);
        if (Object.entries(needs(recipe)).some(([good,qty])=>stock[good]<qty)) return fail('用料已为听雨轩留货，请补货后再试菜。');
      }
      const supply=withdraw(state.stock,recipe,state.day,state.elapsed,state.rotation);
      if (!supply) return fail('需有一份主料与一份辅料才能试菜。');
      book(state,'experiments',16);
      state.ledger.foodCost+=supply.cost;
      state.stock=supply.lots;
      state.seq++;
      const guest=Object.hasOwn(GUESTS,action.guest)?action.guest:'gourmet';
      const job={fresh:supply.freshness,cut:95};
      beginManual(job,recipe,0);
      state.trial={recipe,guest,job,elapsed:0};
      sound='sizzle';
      break;
    }
    case 'trial-step': {
      if (!morning||!state.trial) return fail('请先备好小灶一盘。');
      const {job,recipe,elapsed}=state.trial;
      if (action.move==='pull') {
        tasting=finishTrial(state);
        sound='lab-reveal';
      } else {
        message=intervene(job,recipe,elapsed,action);
        if (!message) return fail('小灶当前不能这样操作。');
        sound=action.move==='toss'?'toss':action.move==='pour'?'simmer':'heat-click';
      }
      break;
    }
    case 'duel-start': {
      const duel=state.duel;
      if (state.phase!=='duel'||duel.player||!duel.brief.methods.includes(action.method)||!Object.hasOwn(SEQUENCES,action.sequence)||!Object.hasOwn(SEASONINGS,action.season)) return fail('选好本场允许的技法、调料与投料时机。');
      duel.player={recipe:competitionRecipe(duel.brief,action.method,action.sequence,action.season),job:{stage:'prep',at:0,fresh:96}};
      sound='bell';
      break;
    }
    case 'duel-step': {
      const duel=state.duel;
      if (state.phase!=='duel'||!duel.player||duel.player.result) return fail('你这一盘尚未开始或已送审。');
      const {job,recipe}=duel.player;
      if (action.move==='chop') {
        message=chop(job,recipe,duel.elapsed);
        if (job.stage==='ready') beginManual(job,recipe,duel.elapsed);
      } else if (action.move==='pull'&&job.stage==='cook') {
        finishFire(job,recipe,duel.elapsed);
        duel.player.result=judgeContest(recipe,job,state.day);
        message='本楼菜盘已交评审。';
      } else message=intervene(job,recipe,duel.elapsed,action);
      if (!message) return fail('这一手还未到时机。');
      sound=action.move==='chop'?'chop':action.move==='toss'?'toss':action.move==='pull'?'serve':'heat-click';
      if (duel.player.result&&duel.rival.result) settleDuel(state);
      break;
    }
    case 'price': {
      const recipe=state.recipes.find(r=>r.id===id), value=Number(action.price);
      if (service || state.phase==='duel' || !recipe || REGIONS[recipe.region].unlock>state.day || !Number.isInteger(value) || value<8 || value>168) return fail('请在非营业时段设定 ¥8–168 的整数菜价。');
      recipe.price=value;
      message='价目已重新挂牌。';
      break;
    }
    case 'open':
      if (!morning || state.trial || !state.recipes.some(r=>r.enabled && REGIONS[r.region].unlock<=state.day)) return fail('请先完成小灶试烹，并挂出至少一道菜。');
      if (rivalToday(state)?.type==='duel'&&!state.duel) declineDuel(state);
      if (rivalToday(state)?.type==='poach' && !state.rivalChoice && state.staff.length) {
        const target=state.staff.toSorted((a,b)=>STAFF[b.key].hire-STAFF[a.key].hire)[0];
        state.staff=state.staff.filter(m=>m.key!==target.key);
        note(state,STAFF[target.key].name+'接受了丰泰楼的挖角。','warn');
      }
      state.phase='service';
      note(state,'酒楼开堂，小二迎客。','good');
      advanceTick(state,0);
      sound='bell';
      break;
    case 'speed':
      if (!service||!SPEEDS.includes(action.speed)) return fail('请在营业中设置 1x、2x 或 4x。');
      if (state.speed===action.speed) return unchanged(previous);
      state.speed=action.speed;
      break;
    case 'master':
    case 'focus': {
      if (!service||!state.tables.some(t=>t.status==='waiting')||state.elapsed<state.masterAt) return fail('入神尚在调息，或堂口没有客桌。');
      state.focusUntil=moment(state.elapsed,FOCUS_SECONDS);
      state.masterAt=moment(state.elapsed,MASTER_COOLDOWN);
      for (const job of state.jobs.filter(j=>j.stage==='cook'&&j.manual)) {
        const method=METHODS[recipeFor(state,job).method];
        if (stoveStatus(job,method).phase!=='warning'||job.id===id) continue;
        job.scorch=Math.max(0,job.scorch-19);
        job.heat=1;
        armFire(job,method,state.elapsed);
      }
      message='食神入神 · 7 秒内刀口与起锅窗口放宽，险灶已降火。';
      note(state,message,'good');
      sound='master';
      break;
    }
    case 'chop':
    case 'stove-heat':
    case 'toss':
    case 'pour':
    case 'pull':
    case 'fast-pass': {
      const job=service&&state.jobs.find(item=>item.id===id);
      if (!job||orderTable(state,job)?.status!=='waiting') return fail('菜签已经离开这个工位。');
      const recipe=recipeFor(state,job),focus=state.elapsed<state.focusUntil;
      if (type==='chop') {
        message=chop(job,recipe,state.elapsed,focus);
        if (!message) return fail('等游标回到金区再落下一刀。');
        sound='chop';
      } else if (type==='pull'&&job.stage==='cook') {
        finishFire(job,recipe,state.elapsed,focus);
        message=recipe.name+' · '+(job.fireFault||'已起锅')+' · 火候 '+job.fire;
        sound=job.fireFault?'dry-pan':'serve';
      } else if (type==='fast-pass'&&job.stage==='plate'&&canPlate(state,job)) {
        const hot=plateHeat(job,state.elapsed).seconds<=Math.max(0,job.manual?2.4:4);
        if (hot) job.quick=true;
        serve(state,job,hot?98:87);
        message=hot?'趁热封香，已亲手上桌。':'已快传。离火太久，余温无法补回。';
        sound='serve';
      } else {
        message=intervene(job,recipe,state.elapsed,{move:type==='stove-heat'?'heat':type,heat:action.heat},focus);
        if (!message) return fail('当前没到这一步，或本锅次数已用完。');
        sound=type==='toss'?'toss':type==='pour'?'simmer':'heat-click';
      }
      dispatchKitchen(state);
      break;
    }
    case 'recommend': {
      const table=service&&state.tables.find(t=>t.id===id);
      const recipe=state.recipes.find(r=>r.id===action.recipe);
      if (!readingMenu(state,table)||table.recommended||!recipe?.enabled) return fail('只可向正在看牌的散客力荐一次。');
      const replaced=state.jobs.find(job=>job.table===table.id&&job.course===recipe.course&&job.stage==='raw');
      const removed=replaced&&recipeFor(state,replaced);
      const stock=banquetStock(state);
      if (removed) for (const [good,qty] of Object.entries(needs(removed))) stock[good]+=qty;
      if (!stockEnough(stock,recipe)) return fail('这道菜的可用冷库食材不足。');
      table.recommended=true;
      const appeal=salesAppeal(recipe,table,state.day);
      const accepted=appeal>=64&&table.total-(removed?.price??0)+recipe.price<=GUESTS[table.guest].budget+22;
      if (accepted) {
        if (replaced) {
          replaced.recipe=recipe.id;
          table.total+=recipe.price-removed.price;
        } else appendOrder(state,table,recipe);
        table.worthTip=(table.worthTip??0)+.12;
        table.deadline=moment(table.deadline,6);
        message=tableName(table)+'采纳力荐 · 赏钱加成，耐心 +6 秒。';
      } else {
        table.deadline=moment(table.deadline,-9);
        if (appeal<51&&replaced&&state.jobs.filter(job=>job.table===table.id).length>1) {
          state.jobs=state.jobs.filter(job=>job!==replaced);
          table.total-=removed.price;
        }
        message=tableName(table)+'婉拒力荐 · 耐心 −9 秒。';
      }
      table.menuUntil=state.elapsed;
      note(state,message,accepted?'service':'warn');
      dispatchKitchen(state);
      sound=accepted?'bell':'knock';
      break;
    }
    case 'gift-tea':
    case 'apologize': {
      const table=service&&state.tables.find(t=>t.id===id&&t.status==='waiting'&&!t.banquet&&t.concern);
      if (!table||table.comforted) return fail('请先选有疑虑的邻桌，每桌安抚一次。');
      if (type==='gift-tea') {
        const side={main:'greens',side:'tofu'};
        if (!stockEnough(banquetStock(state),side)) return fail('赠碟需要一份菜蔬和一份豆腐。');
        const supply=withdraw(state.stock,side,state.day,state.elapsed,state.rotation);
        state.stock=supply.lots;
        state.ledger.foodCost+=supply.cost;
        table.deadline=moment(table.deadline,14);
      } else {
        table.total=0;
        table.waived=true;
        table.deadline=moment(table.deadline,20);
        reputation(state,1);
      }
      table.concern=false;
      table.comforted=true;
      message=tableName(table)+(type==='gift-tea'?'获茶与赠碟，议论已平。':'获免单致歉，议论已平。');
      note(state,message,'good');
      sound='tea';
      break;
    }
    case 'rush':
    case 'tea': {
      const table=service&&state.tables.find(t=>t.id===id&&t.status==='waiting');
      if (!table) return fail('请先点选正在等菜的一桌。');
      if (type==='rush') {
        if (state.priorityTable===id||state.elapsed<state.rushAt) return fail('此桌已经加急，或加急尚在冷却。');
        state.priorityTable=id;
        state.rushAt=moment(state.elapsed,RUSH_COOLDOWN);
        dispatchKitchen(state);
        message='已加急'+tableName(table)+'，优先调度空闲工位。';
      } else {
        if (table.teaAtCourse!==undefined) return fail('此桌已奉过茶。');
        table.teaAtCourse=table.served;
        table.deadline=moment(table.deadline,TEA_SECONDS);
        message='已向'+tableName(table)+'奉茶，等候时间 +'+TEA_SECONDS+' 秒。';
      }
      sound='bell';
      break;
    }
    case 'close':
      if (!service || state.closing) return fail('现在无须再挂满座牌。');
      state.closing=true;
      note(state,'门前挂出满座牌，招待完在席客人即打烊。');
      advanceTick(state,0);
      break;
    case 'next':
      if (state.phase!=='night') return fail('结清今日账目后才可翻日。');
      nextDay(state);
      sound='bell';
      break;
    default:
      return unchanged(previous);
  }
  if (!state.crownedDay&&state.royalPerfectDay&&coronationUnlocked(state)&&coronationProgress(state).every(point=>point.value>=point.target)) {
    state.crownedDay=state.day;
    note(state,'御赐碑文「天下食神 · 一品名楼」，望江名楼自此载入城志。','good');
    sound='bell';
  }
  return {state,sound,message,...(tasting?{tasting}:{})};
}
