import assert from 'node:assert/strict';
import test from 'node:test';
import { chopCue } from '../src/craft.mjs';
import { GOODS, METHODS, RECIPES } from '../src/data.mjs';
import { createGame, marketFor, offer, recipeFor, transition } from '../src/game.mjs';
import { basketQuality } from '../src/market-rules.mjs';
import { available, boilDose, freshness, plateHeat } from '../src/model.mjs';
import { hydrateSave } from '../src/save.mjs';
import { salesAppeal } from '../src/service-events.mjs';
import { knifeDelay, step } from '../test-support/cook.mjs';

const restore=state=>hydrateSave(JSON.parse(JSON.stringify(state)));

test('金区连斩提前交料且刀工满分，偏刀拖累实做成色',()=>{
  const opened=step(createGame(),'open');
  const initial=step(opened,'tick',{dt:opened.tables[0].menuUntil});
  const job=initial.jobs[0];
  const recipe=recipeFor(initial,job);
  let cooked=initial;
  for(let i=0;i<METHODS[recipe.method].chops;i++) {
    cooked=step(cooked,'tick',{dt:knifeDelay(cooked.jobs[0],recipe,cooked.elapsed)});
    cooked=step(cooked,'chop',{id:job.id});
  }
  assert.equal(cooked.jobs[0].cut,100);
  assert.deepEqual(cooked.jobs[0].cuts,[100,100,100]);
  assert.equal(cooked.jobs[0].stage,'cook');
  assert.ok(cooked.elapsed<job.until);
  const miss=step(initial,'chop',{id:job.id});
  assert.equal(step(miss,'chop',{id:job.id}),miss);
  assert.deepEqual(miss.jobs[0].cuts,[54]);
  assert.ok(step(miss,'tick',{dt:4.2}).jobs[0].cut<86);
  assert.equal(chopCue(job,recipe,job.at,true).width>chopCue(job,recipe,job.at).width,true);
});

test('小灶生腥不入菜牌，猛火久沸焦苦，及时加汤降为文火可救',()=>{
  const original=createGame();
  const draft={...RECIPES.find(recipe=>recipe.id==='grouper'),name:'文火斑'};
  const trial=step(original,'research',{recipe:draft,guest:'gourmet'});
  const raw=transition(trial,{type:'trial-step',move:'pull'});
  assert.equal(raw.tasting.sample.fault,'生腥');
  assert.equal(raw.state.recipes.length,original.recipes.length);
  const untilBoil=boilDose(METHODS[draft.method])/1.45;
  const boiling=step(trial,'tick',{dt:untilBoil+1.5});
  assert.ok(boiling.trial.job.scorch>=17);
  assert.equal(transition(boiling,{type:'trial-step',move:'pull'}).tasting.sample.fault,'焦苦');
  const rescued=step(boiling,'trial-step',{move:'pour'});
  assert.equal(rescued.trial.job.heat,1);
  assert.equal(rescued.trial.job.scorch,0);
  assert.equal(step(rescued,'trial-step',{move:'pour'}),rescued);
  assert.deepEqual(restore(rescued),rescued);
  const golden=step(rescued,'tick',{dt:METHODS[draft.method].ideal-rescued.trial.job.dose});
  const done=transition(golden,{type:'trial-step',move:'pull'});
  assert.equal(done.tasting.sample.fire,100);
  assert.equal(done.state.recipes.at(-1).name,draft.name);
  assert.equal(plateHeat({manual:true,fire:95,heldAt:0},3.1,94).warning,true);
});

test('周二灶按指定炉口稳火，其他灶仍由保底帮厨处理',()=>{
  const initial=createGame();
  const start={...initial,expanded:true,staff:[{key:'zhou',role:'stove-three'}]};
  const running=step(step(start,'open'),'tick',{dt:8.2});
  assert.equal(running.jobs.find(job=>job.stage==='cook').station,2);
  const cooked=step(running,'tick',{dt:8});
  assert.ok(cooked.jobs[0].fire>=96);
  const basic=step(step({...start,staff:[]},'open'),'tick',{dt:16.2});
  assert.ok(basic.jobs[0].fire<90);
  assert.ok(cooked.jobs[1].station!==2);
});

test('验底揭示真鲜与损耗，弃陈筐削弱对手额度且保存手牌',()=>{
  const start=createGame();
  const keys=Object.keys(start.market);
  const stale=keys.find(key=>{
    const lot=offer(start,key);
    return lot.opening<lot.benchmark&&basketQuality(start.seed,start.day,key,lot.fresh).grade==='stale';
  });
  const prime=keys.find(key=>basketQuality(start.seed,start.day,key,offer(start,key).fresh).grade==='prime');
  assert.ok(stale&&prime);
  const checked=step(start,'market-inspect',{key:stale});
  const initial=offer(checked,stale);
  const exchange=step(checked,'bid-step',{key:stale,bid:initial.opening});
  assert.equal(exchange.market[stale].auction.round,1);
  assert.deepEqual(restore(exchange),exchange);
  const dropped=step(exchange,'bid-step',{key:stale,move:'drop'});
  assert.equal(dropped.cash,checked.cash);
  assert.ok(dropped.rivalDebt>0);
  assert.ok(offer(dropped,prime).benchmark<offer(start,prime).benchmark);
  const buy=key=>{
    const lot=offer(start,key);
    return step(start,'bid-step',{key,bid:Math.max(lot.benchmark+1,lot.opening),move:'cap'}).stock.slice(start.stock.length);
  };
  const chilled=buy(stale),gift=buy(prime);
  assert.ok(chilled[0].initial<offer(start,stale).fresh);
  assert.ok(chilled[0].decay>gift[0].decay);
  assert.ok(freshness(chilled[0],2)<freshness(gift[0],2));
  assert.equal(gift[1].cost,0);
});

test('看牌荐中提赏，硬推贵菜扣耐心并砍掉菜位',()=>{
  const state=step(createGame(),'open');
  const id=state.tables[0].id;
  const target=recipeFor(state,state.jobs[0]);
  const agreed=step(state,'recommend',{id,recipe:target.id});
  assert.equal(agreed.tables[0].worthTip,.12);
  assert.equal(agreed.tables[0].deadline,state.tables[0].deadline+6);
  assert.equal(step(agreed,'recommend',{id,recipe:target.id}),agreed);
  const expensive={...target,price:168,season:'pepper'};
  const costly={...state,recipes:state.recipes.map(recipe=>recipe.id===target.id?expensive:recipe)};
  assert.ok(salesAppeal(expensive,state.tables[0],state.day)<51);
  const rejected=step(costly,'recommend',{id,recipe:target.id});
  assert.equal(rejected.tables[0].deadline,state.tables[0].deadline-9);
  assert.equal(rejected.jobs.length,state.jobs.length-1);
});

test('实传珍馐促邻桌加点，焦苦引发议论且赠碟真实扣料',()=>{
  const opened=step(createGame(),'open');
  const source={...opened.tables[0],guest:'wellness',menuUntil:0,total:68};
  const neighbor={...source,id:'neighbor',number:2,total:18,scores:[]};
  const recipe=RECIPES.find(r=>r.id==='grouper');
  const plate={id:'plated',table:source.id,recipe:recipe.id,course:recipe.course,stage:'plate',fresh:100,cut:100,fire:100,heldAt:0,toss:{timing:'clean',boost:21}};
  const poised={...opened,tables:[source,neighbor],jobs:[plate,{id:'neighbor-raw',table:neighbor.id,recipe:'lion',course:2,stage:'raw'}]};
  const praised=step(poised,'fast-pass',{id:plate.id});
  assert.ok(praised.jobs[0].result.score>=92);
  assert.equal(praised.tables[1].added,true);
  assert.equal(praised.tables[1].worthTip,.09);
  assert.ok(praised.jobs.some(job=>job.table===neighbor.id&&job.recipe===recipe.id));
  const burnt=step({...poised,jobs:[{...plate,fire:54,scorch:49,fireFault:'焦苦'},poised.jobs[1]]},'fast-pass',{id:plate.id});
  assert.equal(burnt.tables[0].status,'left');
  assert.equal(burnt.tables[1].deadline,neighbor.deadline-7);
  assert.equal(burnt.tables[1].concern,true);
  const restored=step(burnt,'gift-tea',{id:neighbor.id});
  assert.equal(restored.tables[1].concern,false);
  assert.equal(restored.tables[1].deadline,neighbor.deadline+7);
  assert.equal(available(burnt.stock,'tofu',1)-available(restored.stock,'tofu',1),1);
  assert.deepEqual(restore(restored),restored);
});

test('斗菜保存同题与双方炉况，恢复后的时钟与结果一致',()=>{
  const base=createGame();
  const day=6;
  const morning={...base,day,stock:Object.entries(GOODS).map(([good,g])=>({good,qty:20,initial:98,day,cost:g.price})),market:marketFor(day,base.seed)};
  const contest=step(step(step(morning,'duel-accept'),'open'),'fast-forward');
  const live=step(step(contest,'duel-start',{method:contest.duel.brief.methods[0],sequence:'bloom',season:'chili'}),'tick',{dt:8});
  assert.deepEqual(restore(live),live);
  const timedOut=step(live,'tick',{dt:42});
  assert.equal(timedOut.duel.home.result.fault,'超时');
  assert.equal(timedOut.phase,'night');
  assert.deepEqual(step(restore(live),'tick',{dt:42}),timedOut);
});
