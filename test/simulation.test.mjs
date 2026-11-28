import test from 'node:test';
import assert from 'node:assert/strict';
import { BANQUETS, COURSES, EXPANSION, GOODS, GUESTS, METHODS, RECIPES, REGIONS, STAFF } from '../src/data.mjs';
import { banquetBlockers, banquetIngredients, banquetOutcome, banquetStock, banquetTip, checkBanquet, coronationProgress, defenseCost } from '../src/banquets.mjs';
import { canPlate, createGame, houseName, marketFor, netCash, nextArrival, offer, recipeFor, rivalFor, signatureRecipes, stoveCount, transition, VERSION } from '../src/game.mjs';
import { affinity, available, cleanRecipe, fireCutoff, fireDoseLimit, fireScore, flavor, freshness, integrateFire, quality, seasonalRecipe, seasonFor, seasonSupply, stoveStatus, withdraw } from '../src/model.mjs';
import { trialResult } from '../test-support/cook.mjs';
import { hydrateSave, loadProgress, saveProgress, SAVE_KEY } from '../src/save.mjs';

const step = (s,type,args={}) => type==='research'?trialResult(s,args).state:transition(s,{type,...args}).state;
const freshGame = () => createGame(63829);
const eventAt = day => {
  let s=freshGame();
  while (s.day<day) {
    s=step(s,'open');
    s=step(s,'close');
    s=step(s,'tick',{dt:120});
    s=step(s,'next');
  }
  return s;
};
function completeTable(s,table) {
  for (let i=0;i<500&&s.phase==='service'&&s.tables.find(t=>t.id===table.id).status==='waiting';i++) s=step(s,'tick',{dt:.25});
  return s;
}

test('八大菜系、七维风味、七种技法和四档评价',()=>{
  assert.deepEqual(Object.values(REGIONS).map(r=>r.unlock),[1,1,1,1,3,3,5,5]);
  assert.equal(Object.keys(METHODS).length,7);
  assert.equal(COURSES.length,3);
  for(const recipe of RECIPES) {
    const profile=flavor(recipe);
    assert.equal(profile.length,7);
    assert.ok(profile.every(n=>n>=0&&n<=100));
  }
  const recipe=RECIPES[0];
  assert.equal(quality(recipe,{},'office').grade,'传世珍馐');
  assert.equal(quality(recipe,{freshness:84,cut:75,fire:85,plate:90},'office').grade,'绝味');
  assert.equal(quality(recipe,{freshness:61,cut:71,fire:60,plate:70},'office').grade,'佳肴');
  assert.equal(quality(recipe,{freshness:30,cut:60,fire:0,plate:70},'office').grade,'凡品');
});
test('主辅料、调料、开火效果与客群分别改变风味',()=>{
  const hot=RECIPES[0], cold=RECIPES[1];
  assert.ok(flavor(hot)[3]>flavor(cold)[3]);
  assert.ok(flavor(hot)[6]>flavor({...hot,method:'煨'})[6]);
  assert.ok(flavor(hot)[6]>flavor(hot,{fire:20})[6]);
  assert.ok(flavor(cold)[4]>flavor(cold,{freshness:20})[4]);
  assert.ok(flavor({...hot,acid:10})[2]>flavor({...hot,acid:1})[2]);
  assert.ok(affinity(flavor(cold),'wellness')>affinity(flavor(hot),'wellness'));
  assert.ok(affinity(flavor(hot),'office')>affinity(flavor(cold),'office'));
  assert.notDeepEqual(flavor(hot),flavor({...hot,side:'mushroom',season:'broth'}));
});
test('配方校验拒绝未解锁菜系及未知材料，保存用量边界',()=>{
  assert.equal(cleanRecipe({...RECIPES[0],region:'徽菜'},1,'x'),null);
  assert.equal(cleanRecipe({...RECIPES[0],main:'constructor'},1,'x'),null);
  const recipe=cleanRecipe({...RECIPES[0],salt:800,price:3,oil:-1,course:8},1,'x');
  assert.deepEqual([recipe.salt,recipe.price,recipe.oil,recipe.course],[10,8,0,2]);
});
test('迁移库存使用独立批次，筐龄决定鲜度，领料顺序可逆',()=>{
  const lots=[
    {good:'fish',qty:1,day:1,cost:11,initial:100},
    {good:'fish',qty:2,day:2,cost:23,initial:99},
    {good:'greens',qty:2,day:2,cost:6,initial:95},
  ];
  assert.equal(freshness(lots[0],3),0);
  assert.equal(available(lots,'fish',3),2);
  assert.ok(freshness(lots[1],2,120)<freshness(lots[1],2));
  const old=withdraw(lots,RECIPES[1],2);
  const fresh=withdraw(lots,RECIPES[1],2,0,'fresh');
  assert.equal(old.cost,17);
  assert.equal(fresh.cost,29);
  assert.ok(old.freshness<fresh.freshness);
  assert.equal(lots[0].qty,1);
  assert.equal(withdraw(lots,{...RECIPES[1],main:'mushroom'},2),null);
  const double=withdraw(lots,{...RECIPES[1],side:'fish'},2);
  assert.equal(double.lots.filter(l=>l.good==='fish').reduce((n,l)=>n+l.qty,0),1);
});
test('公平竞价边界、同价落标、一次性结算与纯状态',()=>{
  const s=freshGame(),lot=offer(s,'fish');
  const copy=structuredClone(s);
  assert.equal(step(s,'bid-step',{key:'fish',bid:lot.opening-1}),s);
  assert.equal(step(s,'bid-step',{key:'fish',bid:s.cash+1}),s);
  const first=step(s,'bid-step',{key:'fish',bid:lot.opening});
  assert.equal(first.market.fish.status,'open');
  assert.equal(first.cash,s.cash);
  const rival=first.market.fish.auction.rival;
  assert.equal(step(first,'bid-step',{key:'fish',bid:rival}),first);
  const lost=step(first,'bid-step',{key:'fish',move:'drop'});
  assert.equal(lost.market.fish.status,'lost');
  assert.equal(lost.cash,s.cash);
  assert.equal(step(lost,'bid',{key:'fish',bid:lot.benchmark+1}),lost);
  const bid=Math.max(rival,lot.benchmark)+1;
  const won=step(first,'bid-step',{key:'fish',bid,move:'cap'});
  assert.equal(won.market.fish.status,'won');
  assert.equal(won.cash,s.cash-bid);
  assert.equal(won.stock[s.stock.length].qty,lot.qty);
  assert.deepEqual(s,copy);
});
test('验货消耗每日额度，零售限量并产生独立低鲜批次',()=>{
  let s=freshGame();
  s=step(s,'market-inspect',{key:'fish'});
  assert.equal(s.basketChecks,1);
  assert.equal(s.cash,680);
  assert.equal(step(s,'market-inspect',{key:'fish'}),s);
  assert.equal(step(s,'scout'),s);
  const price=offer(s,'greens').retailPrice;
  s=step(s,'retail',{key:'greens',qty:6});
  assert.equal(s.cash,680-6*price);
  assert.equal(s.stock.at(-1).initial,89);
  assert.equal(step(s,'retail',{key:'greens',qty:1}),s);
  assert.equal(step(s,'retail',{key:'pork',qty:.5}),s);
});
test('原创研发消耗用料与现金，挂牌、改价、营业保护',()=>{
  let s=freshGame();
  const recipe={...RECIPES[0],name:'小满鲜椒鸡'};
  s=step(s,'research',{recipe,guest:'office'});
  const r=s.recipes.at(-1);
  assert.equal(r.name,recipe.name);
  assert.equal(r.enabled,true);
  assert.equal(s.cash,664);
  assert.equal(available(s.stock,'chicken',1),8);
  s=step(s,'price',{id:r.id,price:48});
  assert.equal(s.recipes.at(-1).price,48);
  s=step(s,'menu',{id:r.id});
  assert.equal(s.recipes.at(-1).enabled,false);
  s=step(s,'open');
  assert.equal(step(s,'research',{recipe}),s);
  assert.equal(step(s,'price',{id:r.id,price:50}),s);
});
test('基础流水线按 4.2 秒切配，工位独占，两炉可并行',()=>{
  let s=step(freshGame(),'open');
  assert.equal(s.jobs[0].stage,'raw');
  s=step(s,'tick',{dt:s.tables[0].menuUntil});
  assert.ok(Math.abs(s.jobs[0].until-s.jobs[0].at-4.2)<1e-7);
  s=step(s,'tick',{dt:4.2});
  assert.equal(s.jobs[0].stage,'cook');
  assert.equal(s.jobs[0].cut,86);
  assert.equal(s.jobs[1].stage,'prep');
  s=step(s,'tick',{dt:4.2});
  assert.equal(s.jobs[1].stage,'cook');
  assert.notEqual(s.jobs[0].station,s.jobs[1].station);
});
test('黄金五秒，慢煨文火和火候分数',()=>{
  const wok=METHODS.爆, stew=METHODS.煨;
  const start={dose:0,scorch:0};
  const fast=integrateFire({...start,heat:3},5,wok);
  assert.equal(fireScore(fast.dose,fast.scorch,wok),100);
  const weak=integrateFire({...start,heat:1},5,wok);
  assert.ok(fireScore(weak.dose,weak.scorch,wok)<50);
  const slow=integrateFire({...start,heat:1},20,stew);
  assert.equal(fireScore(slow.dose,slow.scorch,stew),100);
  const burnt=integrateFire({...start,heat:3},20,stew);
  assert.ok(burnt.scorch>130);
  const past=integrateFire({...start,heat:3},12,wok);
  assert.ok(fireScore(past.dose,past.scorch,wok)<42);
});
test('基础帮厨按保底火候自行离火并开始装盘',()=>{
  let s=step(freshGame(),'open');
  s=step(s,'tick',{dt:8.2});
  const off=s.jobs[0].cookUntil;
  s=step(s,'tick',{dt:off-s.elapsed});
  const job=s.jobs[0];
  assert.equal(job.stage,'plate');
  assert.equal(job.heldAt,off);
  assert.ok(Math.abs(job.passUntil-off-3.2)<1e-5);
  assert.ok(job.fire>=80&&job.fire<=87);
  assert.equal(job.scorch,0);
});
test('自动传菜按顺序重置耐心并结账',()=>{
  const initial=step(freshGame(),'open');
  assert.equal(canPlate(initial,initial.jobs[1]),false);
  const cooking=step(initial,'tick',{dt:8.2});
  const first=step(cooking,'tick',{dt:cooking.jobs[0].cookUntil-cooking.elapsed+3.2});
  assert.equal(first.tables[0].served,1);
  assert.equal(first.tables[0].deadline,first.elapsed+first.tables[0].patience*.74);
  assert.equal(first.jobs[1].stage,'cook');
  const settled=completeTable(first,first.tables[0]);
  assert.equal(settled.tables[0].status,'paid');
  assert.equal(settled.ledger.sales,settled.tables[0].total);
  assert.ok(settled.rep>initial.rep);
});
test('超时放弃在制菜，提前结束与日薪租金仅结一次',()=>{
  let s=step(freshGame(),'hire',{key:'chen'});
  s=step(s,'open');
  const id=s.jobs[0].id;
  s.tables[0].deadline=1;
  s=step(s,'close');
  const wait=s.tables[0].deadline;
  s=step(s,'tick',{dt:wait+1});
  assert.equal(s.phase,'night');
  assert.equal(s.jobs[0].stage,'waste');
  assert.equal(s.ledger.rent,38);
  assert.equal(s.ledger.wages,21);
  assert.equal(s.ledger.walkouts,1);
  assert.equal(s.history.length,1);
  assert.equal(s.history[0].net,netCash(s.ledger));
  assert.equal(step(s,'close'),s);
  assert.equal(step(s,'tick',{dt:100}),s);
});
test('班底分别影响切配、掌灶和传菜时间及成色',()=>{
  let s=freshGame();
  for (const key of ['chen','lin','zhou']) s=step(s,'hire',{key});
  s=step(s,'assign',{key:'chen',role:'prep'});
  s=step(s,'assign',{key:'lin',role:'prep'});
  assert.equal(s.staff.find(m=>m.key==='chen').role,'off');
  assert.equal(step(s,'assign',{key:'lin',role:'stove'}),s);
  s=step(s,'assign',{key:'chen',role:'pass'});
  s=step(s,'assign',{key:'zhou',role:'stove'});
  s=step(s,'open');
  s=step(s,'tick',{dt:s.tables[0].menuUntil});
  assert.equal(s.jobs[0].until-s.jobs[0].at,STAFF.lin.prep);
  s=step(s,'tick',{dt:STAFF.lin.prep});
  assert.equal(s.jobs[0].station,1);
  assert.ok([81,72].includes(s.jobs[0].cut));
  s=step(s,'tick',{dt:METHODS.爆.ideal});
  assert.equal(s.jobs[0].passUntil-s.elapsed,STAFF.chen.pass);
  assert.ok(s.jobs[0].fire>=96);
  assert.equal(step(s,'tick',{dt:STAFF.chen.pass}).jobs[0].stage,'served');
});
test('竞对配额可用合约恢复或以松茸替代，决策不能重复',()=>{
  const s=eventAt(2);
  assert.equal(rivalFor(s.day).type,'quota');
  assert.equal(offer(s,'fish').qty,2);
  const deal=step(s,'defend',{key:'contract'});
  assert.equal(offer(deal,'fish').qty,5);
  assert.equal(deal.cash,s.cash-48);
  assert.equal(step(deal,'defend',{key:'switch'}),deal);
  const swap=step(s,'defend',{key:'switch'});
  assert.equal(offer(swap,'mushroom').qty,10);
  assert.equal(step(swap,'retail',{key:'fish',qty:3}),swap);
});
test('挖角影响真实班底，可用留任决策保住主厨',()=>{
  const s=step(eventAt(3),'hire',{key:'zhou'});
  assert.equal(step(s,'open').staff.length,0);
  const keep=step(step(s,'defend',{key:'train'}),'open');
  assert.equal(keep.staff[0].key,'zhou');
});
test('职业挑刺影响候菜耐心，公证降低退席处罚',()=>{
  const day=eventAt(4);
  day.stock=Object.entries(GOODS).map(([good,g])=>({good,qty:30,initial:100,day:day.day,cost:g.price}));
  const atCritic=s=>step(step(s,'open'),'tick',{dt:90.1});
  const base=atCritic(day),reserve=atCritic(step(day,'defend',{key:'reserve'}));
  const t=base.tables.find(t=>t.critic);
  assert.ok(t);
  assert.ok(reserve.tables.find(t=>t.critic).patience>t.patience);
  const wait=s=>{
    s.tables.find(table=>table.critic).deadline=s.elapsed+.1;
    return step(s,'tick',{dt:.2}).rep;
  };
  assert.ok(wait(atCritic(step(day,'defend',{key:'audit'})))>wait(base));
});
test('暗访全席及格授牌，授牌后增加一席，达到城南名店条件',()=>{
  let s=eventAt(4);
  s.cash=1600;s.rep=76;
  s.stock=Object.entries(GOODS).map(([good,g])=>({good,qty:30,initial:100,day:s.day,cost:g.price}));
  s=step(step(s,'pace',{key:'quiet'}),'open');
  s=completeTable(s,s.tables[0]);
  s=step(s,'tick',{dt:53.1-s.elapsed});
  const visitor=s.tables.find(t=>t.visit);
  assert.ok(visitor);
  s=step({...s,staff:[{key:'zhou',role:'stove-one'},{key:'chen',role:'pass'}]},'rush',{id:visitor.id});
  s=completeTable(s,visitor);
  assert.equal(s.gold,true);
  assert.equal(s.inspections,1);
  s=step(s,'tick',{dt:151.1-s.elapsed});
  assert.equal(s.arrivals,4);
  s=step(step(s,'close'),'tick',{dt:120});
  assert.equal(s.won,true);
});
test('隔夜老化和报废、解锁、新一日重置档口',()=>{
  let s=eventAt(2);
  assert.ok(s.stock.length);
  assert.ok(s.stock.every(l=>freshness(l,s.day)<l.initial));
  s=step(step(s,'open'),'close');
  s=step(step(s,'tick',{dt:120}),'next');
  assert.equal(s.day,3);
  assert.ok(s.ledger.spoiled>0);
  assert.equal(s.stock.some(l=>l.good==='fish'&&l.day===1),false);
  assert.equal(step(s,'menu',{id:'westlake'}).recipes.find(r=>r.id==='westlake').enabled,true);
  assert.equal(s.market.fish.status,'open');
});
test('当前版本可原样恢复营业中的灶、计时、库存和账目',()=>{
  const s=step(step(freshGame(),'open'),'tick',{dt:9});
  assert.ok(s.jobs.some(job=>job.stage==='cook'));
  const restored=hydrateSave(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored,s);
  assert.deepEqual(step(restored,'tick',{dt:2}),step(s,'tick',{dt:2}));
});
test('v1 与 v2 逐版迁移，兼容空存档、坏数据和未来版本',()=>{
  const items=new Map([
    [SAVE_KEY,'not json'],
    ['god-of-cookery.save.v1',JSON.stringify({version:1,day:2,cash:422,inventory:{fish:3,junk:45},phase:'market',enabledMenu:['grouper']})],
  ]);
  const storage={getItem:key=>items.get(key),setItem:(key,value)=>items.set(key,value)};
  const migrated=loadProgress(storage).state;
  assert.equal(migrated.version,VERSION);
  assert.equal(migrated.phase,'morning');
  assert.equal(migrated.cash,422);
  assert.deepEqual(migrated.stock.map(l=>[l.good,l.qty]),[['fish',3]]);
  assert.deepEqual(migrated.recipes.filter(r=>r.enabled).map(r=>r.id),['grouper']);
  assert.equal(saveProgress(storage,migrated),true);
  assert.deepEqual(loadProgress(storage).state,migrated);
  assert.equal(hydrateSave({version:3,day:-1,cash:10}),null);
  items.set(SAVE_KEY,JSON.stringify({version:VERSION+1}));
  assert.equal(loadProgress(storage).blocked,true);
  const denied={getItem(){throw Error('Denied');},setItem(){throw Error('Denied');}};
  assert.equal(loadProgress(denied).blocked,true);
  assert.equal(saveProgress(denied,migrated),false);
});

test('改价超出白领预算时不接单，菜牌撤完时不能开堂',()=>{
  let s=freshGame();
  for (const r of s.recipes.filter(r=>r.enabled)) s=step(s,'price',{id:r.id,price:GUESTS.office.budget+1});
  assert.equal(step(s,'open').tables.length,0);
  for (const r of s.recipes.filter(r=>r.enabled)) s=step(s,'menu',{id:r.id});
  assert.equal(step(s,'open'),s);
});

test('先成交后签约，已拍批量不改写；存档完整保留成交盘',()=>{
  let s=eventAt(2);
  const offerBefore=offer(s,'fish');
  s=step(s,'bid',{key:'fish',bid:offerBefore.benchmark+1});
  const purchased=step(s,'defend',{key:'contract'});
  const snapshot=offer(purchased,'fish');
  assert.equal(snapshot.qty,offerBefore.qty);
  assert.equal(snapshot.benchmark,offerBefore.benchmark);
  assert.deepEqual(hydrateSave(JSON.parse(JSON.stringify(purchased))),purchased);
});

test('首日仅前两桌各多等 12 秒，次日恢复通常耐心',()=>{
  let s=step(freshGame(),'open');
  assert.equal(s.tables[0].patience,GUESTS.office.patience+12);
  assert.equal(s.tables[0].deadline,GUESTS.office.patience+12);
  s=step(s,'tick',{dt:45.1});
  assert.equal(s.tables[1].patience,GUESTS[s.tables[1].guest].patience+12);
  s=step(s,'tick',{dt:45});
  assert.equal(s.tables[2].patience,GUESTS[s.tables[2].guest].patience);
  const next=step(eventAt(2),'open').tables[0];
  assert.equal(next.patience,GUESTS[next.guest].patience);
});

test('v3 营业存档只给仍在候菜的前两桌补一次耐心',()=>{
  const game=step(freshGame(),'open');
  const payload=structuredClone(game);
  payload.version=3;
  const table=payload.tables[0];
  table.served=1;
  table.patience=42;
  table.deadline=39;
  const migrated=hydrateSave(payload);
  assert.equal(migrated.tables[0].patience,54);
  assert.equal(migrated.tables[0].deadline,39+12*.74);
  assert.deepEqual(hydrateSave(migrated),migrated);
});

test('炉灶视觉共用实际火候边界，焦苦倒计时对应强制撤火',()=>{
  const wok=METHODS.爆;
  const base={heat:3,dose:0,scorch:0};
  assert.equal(stoveStatus(base,wok).phase,'warming');
  for (const dose of [wok.min,wok.ideal,wok.max]) assert.equal(stoveStatus({...base,dose},wok).phase,'golden');
  const over={...base,...integrateFire(base,wok.max+2,wok)};
  assert.deepEqual(stoveStatus(over,wok),{phase:'warning',remaining:6});
  assert.equal(fireCutoff({...over,...integrateFire(over,5.9,wok)},wok),false);
  assert.equal(fireCutoff({...over,...integrateFire(over,6,wok)},wok),true);
  const stew=METHODS.煨;
  const scorching={...base,...integrateFire(base,1,stew)};
  assert.ok(scorching.dose<stew.min);
  const alarm=stoveStatus(scorching,stew);
  assert.equal(alarm.phase,'warning');
  assert.ok(fireCutoff({...scorching,...integrateFire(scorching,alarm.remaining+.001,stew)},stew));
  assert.ok(stoveStatus({...scorching,heat:1},stew).remaining>alarm.remaining);
});

test('倍速与快进使用相同营业事件，收入和扣料一致',()=>{
  const initial=step(freshGame(),'open');
  const fast=step(initial,'fast-forward');
  assert.equal(fast.phase,'night');
  assert.equal(fast.ledger.tables,4);
  assert.equal(fast.ledger.walkouts,0);
  assert.ok(fast.cash>initial.cash);
  for (const speed of [1,2,4]) {
    let running=step(initial,'speed',{speed});
    for (let frames=0;running.phase==='service'&&frames<400;frames++) running=step(running,'tick',{dt:.41});
    assert.deepEqual(running,{...fast,speed});
  }
  assert.equal(step(initial,'speed',{speed:3}),initial);
});
test('自动传菜跳过乱序菜，并保持正在装盘的菜不被抢占',()=>{
  const s=step(freshGame(),'open');
  const [first,late]=s.jobs;
  Object.assign(late,{stage:'plate',fresh:99,cut:86,fire:91,heldAt:0});
  assert.equal(step(s,'tick',{dt:1}).jobs[1].passUntil,undefined);
  const on=step(s,'tick',{dt:8.2});
  const plated=step(on,'tick',{dt:on.jobs[0].cookUntil-on.elapsed});
  assert.ok(plated.jobs[0].passUntil);
  assert.equal(plated.jobs[1].passUntil,undefined);
  assert.ok(Math.abs(step(plated,'tick',{dt:5}).jobs[1].passUntil-plated.jobs[0].passUntil-3.2)<1e-5);
});
test('绝味与传世珍馐保留试菜实测图谱和分数，低于门槛不入榜',()=>{
  let s=step(freshGame(),'research',{recipe:{...RECIPES[0],name:'椒香新谱'},guest:'office'});
  const first=s.recipes.at(-1);
  assert.deepEqual(first.signature,{day:1,score:91,profile:[51,42,48,61,66,89,80],guest:'office'});
  s=step(s,'research',{recipe:{...RECIPES[0],name:'双味斑',main:'fish',side:'fish',salt:2,sweet:4,acid:2,oil:1},guest:'gourmet'});
  assert.equal(s.recipes.at(-1).signature.score,93);
  assert.equal(s.recipes.at(-1).image,'grouper');
  s=step(s,'research',{recipe:{...RECIPES[0],name:'试味失败',region:'粤菜',salt:10,sweet:10,acid:10,oil:10,season:'pepper'},guest:'wellness'});
  assert.equal(s.recipes.at(-1).signature,undefined);
  assert.deepEqual(signatureRecipes(s).map(r=>r.name),['双味斑','椒香新谱']);
  assert.deepEqual(hydrateSave(JSON.parse(JSON.stringify(s))),s);
});

test('慕名客锁定挂牌招牌菜，仅在全席结账后收取一次席金',()=>{
  let s=step(freshGame(),'research',{recipe:{...RECIPES[0],name:'椒香新谱'},guest:'office'});
  const signature=s.recipes.at(-1);
  s=step(s,'open');
  s=step(s,'tick',{dt:153.9});
  assert.equal(nextArrival(s),154);
  s=step(s,'tick',{dt:.2});
  const booking=s.tables.find(t=>t.signature===signature.id);
  assert.equal(booking.premium,40);
  assert.equal(s.ledger.premiums,0);
  const jobs=s.jobs.filter(j=>j.table===booking.id);
  assert.ok(jobs.some(j=>j.recipe===signature.id));
  assert.equal(jobs.reduce((n,j)=>n+recipeFor(s,j).price,40),booking.total);
  s=hydrateSave(JSON.parse(JSON.stringify(s)));
  const before=s.cash;
  s=completeTable(s,booking);
  assert.equal(s.tables.find(t=>t.id===booking.id).status,'paid');
  assert.equal(s.ledger.premiums,40);
  assert.equal(s.ledger.sales,s.tables.filter(t=>t.status==='paid').reduce((sum,t)=>sum+t.total,0));
  assert.ok(s.cash>before);
  s=step(s,'tick',{dt:60});
  assert.equal(s.tables.filter(t=>t.signature).length,1);
  assert.equal(s.ledger.premiums,40);
});

test('撤牌、缺货和提前收客不产生包桌，金字招牌额外客流仍独立',()=>{
  const s=step(freshGame(),'research',{recipe:{...RECIPES[0],name:'青瓷川鸡'},guest:'office'});
  const id=s.recipes.at(-1).id;
  const shut=step(step(s,'open'),'close');
  const unlisted=step(step(s,'menu',{id}),'open');
  const thin=step({...s,stock:s.stock.filter(l=>l.good!=='chicken')},'open');
  for (const state of [shut,unlisted,thin]) {
    const finished=step(state,'tick',{dt:155});
    assert.equal(finished.tables.some(t=>t.signature),false);
    assert.equal(finished.ledger.premiums,0);
  }
  assert.ok(step(thin,'tick',{dt:155}).notes.some(n=>n.text.includes('未能接帖')));
  const crowded=step(step({...s,gold:true},'open'),'tick',{dt:155});
  assert.equal(crowded.arrivals,6);
  assert.equal(crowded.tables.filter(t=>t.signature).length,1);
});

test('立春、芒种、白露、冬至各四日，并在第十七日复归立春',()=>{
  assert.deepEqual([1,4,5,8,9,12,13,16,17].map(day=>{
    const term=seasonFor(day);
    return [term.name,term.dayInTerm];
  }),[['立春',1],['立春',4],['芒种',1],['芒种',4],['白露',1],['白露',4],['冬至',1],['冬至',4],['立春',1]]);
  const start={...freshGame(),day:4,phase:'night'};
  const after=step(start,'next');
  assert.equal(after.day,5);
  assert.ok(after.notes.some(n=>n.text.includes('时值芒种')));
  assert.equal(after.market.yellowcrab.qty,GOODS.yellowcrab.lot);
});

test('过季食材参考单价与零售价均上涨 200%，当季扩大批售和零售配额',()=>{
  const start=freshGame();
  const summer={...start,day:5,market:marketFor(5,start.seed)};
  const spring=offer(start,'bamboo'),out=offer(summer,'bamboo');
  assert.equal(out.unitPrice,spring.unitPrice*3);
  assert.equal(out.retailPrice,spring.retailPrice*3);
  assert.equal(out.qty,2);
  assert.ok(spring.qty>out.qty);
  assert.equal(step(summer,'retail',{key:'bamboo',qty:3}),summer);
  const buy=step(summer,'retail',{key:'bamboo',qty:2});
  assert.equal(buy.cash,summer.cash-out.retailPrice*2);
  assert.equal(offer(buy,'bamboo').retailRemaining,0);
  assert.equal(seasonSupply(GOODS.fish,5).price,GOODS.fish.price);
});

test('旬味只给鲜、香各乘 1.2 后封顶，主辅同时入旬也只加成一次',()=>{
  const recipe={...RECIPES[0],main:'autumncrab',side:'autumncrab'};
  const out=flavor(recipe,{day:8});
  const current=flavor(recipe,{day:9});
  assert.ok(seasonalRecipe(recipe,9));
  for (let i=0;i<7;i++) assert.equal(current[i],[4,5].includes(i)?Math.min(100,Math.round(out[i]*1.2)):out[i]);
  assert.ok(quality(recipe,{day:9},'office').score>quality(recipe,{day:8},'office').score);
  assert.ok(seasonalRecipe({...recipe,main:'chicken'},12));
  assert.equal(seasonalRecipe({...recipe,main:'chicken'},13),false);
});

test('冷库跨节气保留实际进货成本，炉上按当前节气结算旬味',()=>{
  const day=8,base=freshGame();
  let s={...base,day,market:marketFor(day,base.seed),stock:[{good:'tofu',qty:5,day,initial:97,cost:5}]};
  s=step(s,'retail',{key:'autumncrab',qty:2});
  const paid=s.stock.at(-1).cost;
  s=step({...s,phase:'night'},'next');
  assert.equal(s.stock.at(-1).cost,paid);
  assert.equal(s.market.autumncrab.qty,GOODS.autumncrab.lot);
  assert.ok(freshness(s.stock.at(-1),9)<89);
  const active=s.recipes.filter(r=>r.enabled).map(r=>r.id);
  for (const id of [...active,'autumncrab']) s=step(s,'menu',{id});
  s=step(s,'open');
  const id=s.jobs[0].id;
  const guest=s.tables[0].guest;
  s=completeTable(s,s.tables[0]);
  const job=s.jobs[0],recipe=recipeFor(s,job);
  const factors={freshness:job.fresh,cut:job.cut,fire:job.fire,plate:90};
  assert.deepEqual(job.result,quality(recipe,{...factors,day:9},guest));
  assert.ok(job.result.score>quality(recipe,{...factors,day:8},guest).score);
});

test('扩建同时校验时段、现金与声望，费用只收一次并增加次晚维护费',()=>{
  const base=freshGame();
  assert.equal(stoveCount(base),2);
  assert.equal(step({...base,cash:EXPANSION.cash-1,rep:EXPANSION.reputation},'expand').expanded,false);
  assert.equal(step({...base,cash:EXPANSION.cash,rep:EXPANSION.reputation-.1},'expand').expanded,false);
  assert.equal(step({...base,cash:EXPANSION.cash,rep:EXPANSION.reputation,phase:'service'},'expand').expanded,false);
  const upgraded=step({...base,cash:EXPANSION.cash,rep:EXPANSION.reputation},'expand');
  assert.equal(houseName(upgraded),'望江名楼');
  assert.equal(stoveCount(upgraded),3);
  assert.equal(upgraded.cash,EXPANSION.cash-EXPANSION.cost);
  assert.equal(upgraded.ledger.construction,EXPANSION.cost);
  assert.equal(netCash(upgraded.ledger),-EXPANSION.cost);
  assert.equal(step(upgraded,'expand'),upgraded);
  const opened=step(step(upgraded,'open'),'close');
  const closed=step(opened,'tick',{dt:70});
  assert.equal(closed.ledger.rent,38+EXPANSION.upkeep);
  assert.equal(step(closed,'next').expanded,true);
});

function expandedFixture(day=9) {
  const base=freshGame();
  let state={...base,day,cash:2300,rep:69,market:marketFor(day,base.seed)};
  state.stock=Object.entries(GOODS).map(([good,item])=>({good,qty:24,day,initial:97,cost:item.price}));
  state=step(state,'expand');
  const recipe={...RECIPES[0],name:'双味斑',main:'fish',side:'fish',salt:2,sweet:4,acid:2,oil:1};
  state=step(state,'research',{recipe,guest:'gourmet'});
  for (const id of ['springbamboo','autumncrab',...(day>=3?['soup']:[])]) state=step(state,'menu',{id});
  const signature=state.recipes.find(r=>r.name==='双味斑');
  return {state,signature,saltMenu:['smoked','kung',signature.id,'autumncrab','lion']};
}

test('盐商宴锁定一冷三热一汤，校验挂牌、去重、等级及全席用料',()=>{
  const {state,saltMenu}=expandedFixture();
  const hold=(menu,fixture=state)=>transition(fixture,{type:'book-banquet',key:'salt',menu});
  assert.match(hold(saltMenu.slice(0,4)).message,/配齐/);
  assert.match(hold(['smoked','kung','kung','autumncrab','lion']).message,/重复/);
  assert.match(hold(['smoked','kung','grouper','autumncrab','lion']).message,/绝味/);
  assert.match(hold(['lion',...saltMenu.slice(1,-1),'smoked']).message,/不符/);
  const shortage={...state,stock:state.stock.filter(lot=>lot.good!=='chicken')};
  assert.match(hold(saltMenu,shortage).message,/走地鸡/);
  const unlisted=step(state,'menu',{id:'smoked'});
  assert.match(hold(saltMenu,unlisted).message,/挂牌/);
  const signed=hold(saltMenu).state;
  assert.equal(signed.banquet.status,'reserved');
  assert.equal(signed.cash,state.cash);
  assert.equal(signed.banquet.total,BANQUETS.salt.fee+saltMenu.reduce((total,id)=>total+state.recipes.find(r=>r.id===id).price,0));
  assert.equal(hold(saltMenu,signed).state,signed);
  assert.equal(step(signed,'menu',{id:'smoked'}),signed);
  assert.equal(step(signed,'price',{id:'smoked',price:85}).banquet.total,signed.banquet.total);
  const canceled=step(signed,'cancel-banquet');
  assert.equal(canceled.banquet,null);
  assert.deepEqual(banquetStock(canceled),banquetStock(state));
});

test('诗会要求当季菜，豪门寿宴要求传世珍馐和两道汤',()=>{
  const spring=expandedFixture(1),autumn=expandedFixture();
  const poems=['smoked','springbamboo',spring.signature.id,'lion'];
  assert.ok(checkBanquet(spring.state,'poets',poems).total);
  assert.match(checkBanquet(autumn.state,'poets',poems).error,/旬味/);
  const longevity=[...autumn.saltMenu,'soup'];
  assert.ok(checkBanquet(autumn.state,'longevity',longevity).total);
  const ordinary=structuredClone(autumn.state);
  ordinary.recipes.find(recipe=>recipe.id===autumn.signature.id).signature.score=91;
  assert.match(checkBanquet(ordinary,'longevity',longevity).error,/传世珍馐/);
  for (const [state,key,menu] of [[spring.state,'poets',poems],[autumn.state,'longevity',longevity]]) {
    const booked=step(state,'book-banquet',{key,menu});
    const ended=step(step(booked,'open'),'fast-forward');
    assert.equal(ended.banquet.status,'paid');
    assert.equal(ended.tables.find(table=>table.banquet===key).served,menu.length);
    assert.equal(ended.ledger.banquetSales,booked.banquet.total);
  }
});

test('接帖留货优先于散客和试菜，挂满座牌仍准时接待雅间',()=>{
  const {state,saltMenu}=expandedFixture();
  const lean={...state,stock:state.stock.map(lot=>lot.good==='chicken'?{...lot,qty:2}:lot)};
  let running=step(lean,'book-banquet',{key:'salt',menu:saltMenu});
  assert.equal(banquetStock(running).chicken,0);
  const attempt=transition(running,{type:'research',recipe:{...RECIPES[0],name:'留货校验'},guest:'office'});
  assert.equal(attempt.state,running);
  assert.match(attempt.message,/留货/);
  running=step(step(running,'open'),'close');
  assert.ok(!running.jobs.some(job=>recipeFor(running,job).main==='chicken'));
  assert.equal(nextArrival(running),BANQUETS.salt.at);
  assert.equal(step(running,'tick',{dt:65}).phase,'service');
  running=step(running,'tick',{dt:66.1});
  assert.equal(running.banquet.status,'seated');
  const banquet=running.tables.find(table=>table.banquet);
  assert.deepEqual(running.jobs.filter(job=>job.table===banquet.id).map(job=>job.recipe),saltMenu);
  assert.equal(step(running,'cancel-banquet'),running);
});

test('雅间同类菜仍按宴签次序传，真的超时才散席且不计收入',()=>{
  const {state,saltMenu}=expandedFixture();
  let running=step(state,'book-banquet',{key:'salt',menu:saltMenu});
  running=step(step(running,'open'),'close');
  running=step(running,'tick',{dt:66.1});
  const room=running.tables.find(table=>table.banquet);
  const timed=structuredClone(running);
  timed.tables.find(table=>table.id===room.id).deadline=running.elapsed+.2;
  const missed=step(timed,'tick',{dt:1});
  assert.equal(missed.banquet.status,'failed');
  assert.equal(missed.ledger.banquetSales,0);
  const ending=step(running,'fast-forward');
  assert.equal(ending.banquet.status,'paid');
  const courses=ending.jobs.filter(job=>job.table===room.id);
  assert.deepEqual(courses.map(job=>job.recipe),saltMenu);
  assert.ok(courses.every((job,i)=>job.stage==='served'&&(!i||job.passUntil>courses[i-1].passUntil)));
});
test('雅间结席时按菜品和节奏结算，一次入账且存盘保持官绅声望',()=>{
  const {state,saltMenu}=expandedFixture();
  let running=step(state,'book-banquet',{key:'salt',menu:saltMenu});
  running=step(step(step(running,'open'),'close'),'tick',{dt:66.1});
  const sales=running.ledger.sales;
  const room=running.tables.find(table=>table.banquet);
  running=completeTable(running,room);
  const paid=running.tables.find(table=>table.id===room.id);
  assert.equal(running.banquet.status,'paid');
  const outcome=banquetOutcome(paid,BANQUETS.salt);
  assert.equal(paid.satisfaction,outcome.score);
  assert.ok(outcome.tip>0);
  assert.equal(running.ledger.sales,sales+room.total);
  assert.equal(running.ledger.banquetSales,room.total);
  assert.equal(running.ledger.banquetTips,outcome.tip);
  assert.equal(running.standing,outcome.standing);
  const closed=step(running,'tick',{dt:1});
  assert.equal(closed.history[0].banquetSales,room.total);
  assert.deepEqual(hydrateSave(JSON.parse(JSON.stringify(closed))),closed);
  assert.equal(step(closed,'next').standing,outcome.standing);
  const scores=[91,92,94,93,90];
  assert.equal(banquetOutcome({scores,intervals:[9,9,10,11]},BANQUETS.salt).tip,250);
  assert.ok(banquetOutcome({scores,intervals:[20,20,20,20]},BANQUETS.salt).tip<250);
});

test('扩建自动调度第三口灶且可读回进行中的雅间，旧 v4 保持两灶',()=>{
  const {state,saltMenu}=expandedFixture();
  let running=step(step(state,'book-banquet',{key:'salt',menu:saltMenu}),'open');
  running=step(running,'tick',{dt:94});
  assert.equal(stoveCount(running),3);
  assert.ok(running.jobs.some(job=>job.station===2));
  assert.deepEqual(hydrateSave(JSON.parse(JSON.stringify(running))),running);
  const old={...freshGame(),version:4};
  old.recipes=old.recipes.filter(recipe=>!GOODS[recipe.main].term);
  old.market=Object.fromEntries(Object.entries(old.market).filter(([key])=>!GOODS[key].term));
  const migrated=hydrateSave(old);
  assert.equal(stoveCount(migrated),2);
  assert.equal(migrated.banquet,null);
  assert.equal(migrated.market.bamboo.qty,GOODS.bamboo.lot);
  assert.equal(migrated.recipes.find(r=>r.id==='springbamboo').enabled,false);
});
test('宴帖提示区分未研发、未挂牌、旬味菜与菜位冲突',()=>{
  const initial=freshGame();
  assert.ok(banquetBlockers(initial,BANQUETS.salt).some(text=>text.includes('缺绝味')));
  assert.ok(banquetBlockers(initial,BANQUETS.poets).includes('请挂牌当季旬味菜'));
  const {state,signature}=expandedFixture();
  const unlisted=step(state,'menu',{id:signature.id});
  assert.ok(banquetBlockers(unlisted,BANQUETS.longevity).includes('请挂牌传世珍馐招牌菜'));
  assert.ok(banquetBlockers(state,BANQUETS.poets).some(text=>text.includes('争用同一菜位')));
  assert.deepEqual(banquetBlockers({...state,standing:9},BANQUETS.royal),['官绅声望 9 / 10']);
  assert.deepEqual(banquetBlockers({...state,standing:10},BANQUETS.royal),[]);
});

test('宴帖余量逐菜扣减，两份相同原料合计，冲突与缺口可见',()=>{
  const {state,signature,saltMenu}=expandedFixture();
  const thin={...state,stock:state.stock.map(lot=>lot.good==='chicken'?{...lot,qty:1}:lot)};
  const usage=banquetIngredients(thin,['smoked','kung','',signature.id]);
  assert.equal(usage.before[1].chicken,0);
  assert.equal(usage.before[2].chicken,-1);
  assert.deepEqual(usage.totals.find(item=>item.good==='chicken'),{good:'chicken',used:2,free:1,remaining:-1});
  assert.equal(usage.totals.find(item=>item.good==='fish').used,2);
  assert.ok(checkBanquet(thin,'salt',saltMenu).shortages.some(item=>item.good==='chicken'));
});

test('官绅折扣按四点进阶，最高三成；结席赏钱阶梯使用结席前的声望',()=>{
  assert.deepEqual([0,3,4,8,12,40].map(standing=>defenseCost(58,standing)),[58,58,53,47,41,41]);
  assert.equal(defenseCost(12,40),9);
  assert.deepEqual([0,3,4,8,12,40].map(standing=>banquetTip(BANQUETS.salt,standing)),[250,250,275,300,325,500]);
  const s={...eventAt(3),cash:53,standing:4};
  const after=step(s,'defend',{key:'retain'});
  assert.equal(after.cash,0);
  assert.equal(after.ledger.defense,53);
  assert.equal(after.rivalChoice,'retain');
  assert.equal(step(after,'defend',{key:'train'}),after);
  const table={scores:[92,92,92,92,92],intervals:[9,9,9,9]};
  assert.equal(banquetOutcome(table,BANQUETS.salt,4).tip,275);
});

test('炉灶表盘的满量程由同一撤火阈值定义',()=>{
  for (const method of Object.values(METHODS)) {
    const top=fireDoseLimit(method);
    assert.equal(top,method.max+8);
    assert.equal(fireCutoff({dose:top-.01,scorch:0},method),false);
    assert.equal(fireCutoff({dose:top,scorch:0},method),true);
  }
});

function royalService() {
  const {state,saltMenu}=expandedFixture();
  const ready={...state,standing:10,won:true,gold:true,rep:92,cash:3050};
  const menu=[...saltMenu,'soup'];
  assert.match(checkBanquet({...ready,standing:9},'royal',menu).error,/10/);
  let game=step({...ready,staff:[{key:'chen',role:'prep'},{key:'lin',role:'pass'},{key:'zhou',role:'stove'}]},'book-banquet',{key:'royal',menu});
  assert.equal(game.banquet.status,'reserved');
  game=step(step(step(game,'open'),'close'),'tick',{dt:80.125});
  return game;
}

function cookRoyalMenu(state,underheat=false) {
  const room=state.tables.find(table=>table.banquet==='royal');
  if (!underheat) {
    state=step(state,'rush',{id:room.id});
    for(let i=0;i<600&&state.phase==='service'&&state.banquet.status==='seated';i++) {
      const plate=state.jobs.find(job=>job.table===room.id&&job.stage==='plate'&&canPlate(state,job));
      state=plate?step(state,'fast-pass',{id:plate.id}):step(state,'tick',{dt:.125});
    }
  }
  return step(state,'fast-forward');
}

test('钦差御宴从排灶到完美结席并加冕，赐额可存盘且可继续经营',()=>{
  const started=royalService();
  assert.equal(started.banquet.status,'seated');
  const ending=cookRoyalMenu(started);
  assert.equal(ending.banquet.status,'paid');
  assert.equal(ending.standing,18);
  assert.equal(ending.ledger.banquetTips,840);
  assert.equal(ending.royalPerfectDay,ending.day);
  assert.equal(ending.crownedDay,ending.day);
  assert.ok(coronationProgress(ending).every(goal=>goal.value>=goal.target));
  assert.deepEqual(hydrateSave(JSON.parse(JSON.stringify(ending))),ending);
  const tomorrow=step(step(ending,'tick',{dt:30}),'next');
  assert.equal(tomorrow.day,ending.day+1);
  assert.equal(tomorrow.crownedDay,ending.day);
  assert.equal(step(tomorrow,'open').phase,'service');
});

test('御宴热度或间隔失准不加冕，完美记录可等待尚未满足的终局条件',()=>{
  const started=royalService();
  const underheat=cookRoyalMenu(started,true);
  assert.equal(underheat.banquet.status,'paid');
  assert.equal(underheat.royalPerfectDay,null);
  assert.equal(underheat.standing,10);
  const table={scores:Array(6).fill(96),intervals:[9,9,14,9,9]};
  assert.equal(banquetOutcome(table,BANQUETS.royal,16,Array(6).fill(99)).perfect,false);
  const tooEarly=cookRoyalMenu({...started,won:false,gold:false,cash:100,rep:80});
  assert.equal(tooEarly.royalPerfectDay,started.day);
  assert.equal(tooEarly.crownedDay,null);
  const eligible={...step(tooEarly,'next'),won:true,rep:94,cash:4500};
  assert.equal(step(eligible,'open').crownedDay,eligible.day);
});

test('v5 席单、在场宴席和声望原样迁移，加冕字段默认未达成',()=>{
  const {state,saltMenu}=expandedFixture();
  const former=step({...state,standing:12},'book-banquet',{key:'salt',menu:saltMenu});
  const seated=step(step(step(former,'open'),'close'),'tick',{dt:66.1});
  assert.equal(seated.banquet.status,'seated');
  for (const fixture of [former,seated]) {
    const old={...fixture,version:5};
    delete old.royalPerfectDay;
    delete old.crownedDay;
    assert.deepEqual(hydrateSave(old),{...fixture,duelStart:fixture.day+1});
  }
});
