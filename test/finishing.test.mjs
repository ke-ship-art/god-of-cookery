import assert from 'node:assert/strict';
import test from 'node:test';
import { tastingWindow } from '../src/banquets.mjs';
import { CODEX_KEY, collectCodex, loadCodex } from '../src/codex.mjs';
import { BANQUETS, DUEL, RECIPES } from '../src/data.mjs';
import { createGame, marketFor, offer, rivalClosed, rivalToday, transition, VERSION } from '../src/game.mjs';
import { plateHeat } from '../src/model.mjs';
import { hydrateSave, SAVE_KEY, saveProgress } from '../src/save.mjs';
import { playDuel } from '../test-support/cook.mjs';

const step=(state,type,fields={})=>transition(state,{type,...fields}).state;

test('传菜余温遵循四秒宽限，御宴低于 94 分才变为预警',()=>{
  const job={heldAt:12,fire:94};
  assert.deepEqual(plateHeat(job,16,94),{seconds:4,fire:94,warning:false});
  assert.deepEqual(plateHeat(job,16.5,94),{seconds:4.5,fire:93.1,warning:true});
  assert.equal(plateHeat(job,16.5).warning,false);
  assert.equal(plateHeat(job,120,94).fire,0);
  assert.equal(plateHeat({fire:99},99,94).seconds,0);
});

test('御宴的 13 秒线按续菜耐心刻度显示，逾时仍在候菜',()=>{
  const table={banquet:'royal',status:'waiting',served:1,lastDishAt:24,deadline:40};
  assert.deepEqual(tastingWindow(table,37),{limit:13,marker:(BANQUETS.royal.gap-13)/BANQUETS.royal.gap*100,late:false});
  assert.equal(tastingWindow(table,37.05).late,true);
  assert.equal(tastingWindow({...table,served:0},37.05),null);
  assert.equal(tastingWindow({...table,banquet:'salt'},37.05),null);
  assert.equal(tastingWindow({...table,status:'paid'},37.05),null);
});

test('入神缓解干烧但不直接给满分，七秒状态与冷却可恢复',()=>{
  const state=step(step(createGame(),'open'),'tick',{dt:9});
  const job=state.jobs[0];
  const heated=step(state,'stove-heat',{id:job.id,heat:3});
  Object.assign(heated.jobs[0],{scorch:26});
  const {state:rich,sound}=transition(heated,{type:'focus'});
  assert.equal(sound,'master');
  assert.equal(rich.focusUntil,rich.elapsed+7);
  assert.ok(rich.masterAt>rich.focusUntil);
  assert.equal(rich.jobs[0].heat,1);
  assert.equal(rich.jobs[0].scorch,7);
  assert.equal(rich.jobs[0].fire,undefined);
  assert.equal(step(rich,'focus'),rich);
  const rebound=hydrateSave(JSON.parse(JSON.stringify(rich)));
  assert.deepEqual(rebound,rich);
});

test('加急优先等待队列，保留当前工位，奉茶每桌只用一次且不改御宴赏味时限',()=>{
  const state=step(step(createGame(),'open'),'tick',{dt:4});
  const original=state.tables[0];
  const other={...original,id:'t-rush',deadline:original.deadline+10};
  state.tables.push(other);
  state.jobs.push({...state.jobs[1],id:'j-rush',table:other.id});
  const rushed=step(state,'rush',{id:other.id});
  assert.equal(rushed.jobs[0].stage,'prep');
  assert.equal(rushed.priorityTable,other.id);
  assert.equal(step(rushed,'rush',{id:original.id}),rushed);
  assert.equal(step(rushed,'tick',{dt:4.2}).jobs.at(-1).stage,'prep');
  const teed=step(rushed,'tea',{id:other.id});
  assert.equal(teed.tables.at(-1).deadline,other.deadline+18);
  assert.equal(step(teed,'tea',{id:other.id}),teed);
  const royal={...other,banquet:'royal',lastDishAt:10,served:1,deadline:26,teaAtCourse:undefined};
  const stored=step({...state,tables:[original,royal]},'tea',{id:royal.id}).tables.at(-1);
  assert.equal(stored.deadline,44);
  assert.equal(stored.lastDishAt,10);
  assert.equal(tastingWindow(stored,23).late,false);
  assert.equal(tastingWindow(stored,23.01).late,true);
});

test('v7 手切、炉上、待传的存档可原地接管，保留半成品和已耗库存',()=>{
  let old=step(step(createGame(),'open'),'tick',{dt:4});
  old={...old,version:7};
  const [first,second]=old.jobs;
  first.cuts=[84];
  first.lastCut=0;
  delete first.until;
  Object.assign(second,{stage:'cook',station:1,dose:8,scorch:0,heat:1,fresh:95,cut:90});
  const revived=hydrateSave(old);
  assert.equal(revived.version,VERSION);
  assert.deepEqual(revived.stock,old.stock);
  assert.deepEqual(revived.jobs[0].cuts,[84]);
  assert.equal(revived.jobs[0].until,6.8);
  assert.equal(revived.jobs[1].dose,8);
  assert.equal(revived.jobs[1].cookUntil,16);
  const closed=step(revived,'fast-forward');
  assert.equal(closed.tables[0].status,'paid');
  assert.equal(closed.jobs[0].cut,85);

  const cooking=step(step(createGame(),'open'),'tick',{dt:8.2});
  const passing=step(cooking,'tick',{dt:cooking.jobs[0].cookUntil-cooking.elapsed+.3});
  const deadline=passing.jobs[0].passUntil;
  passing.version=7;
  const resumedPass=hydrateSave(passing);
  assert.equal(resumedPass.jobs[0].passUntil,deadline);
  assert.equal(step(resumedPass,'tick',{dt:deadline-resumedPass.elapsed}).tables[0].served,1);
});

function duelMorning() {
  const state=createGame();
  return {...state,day:6,market:marketFor(6,state.seed)};
}

function duelService(state,scores,unfinished=[]) {
  const open=step(step(state,'duel-accept'),'open');
  Object.assign(open,{closing:true,jobs:[],tables:[
    {...open.tables[0],status:'paid',scores},
    {...open.tables[0],id:'table-lost',status:'left',scores:unfinished},
  ]});
  return open;
}

test('第六日接帖押注仅一次，婉拒与未回帖开堂各减一次声望',()=>{
  const state=duelMorning();
  assert.equal(rivalToday(state).type,'duel');
  assert.notEqual(rivalToday({...state,day:5}).type,'duel');
  const accepted=step(state,'duel-accept');
  assert.equal(accepted.cash,state.cash-DUEL.stake);
  assert.equal(accepted.ledger.duelStake,200);
  assert.equal(step(accepted,'duel-accept'),accepted);
  assert.equal(step({...state,cash:199},'duel-accept').duel,null);
  const declined=step(state,'duel-decline');
  assert.equal(declined.rep,state.rep-1);
  assert.equal(step(declined,'open').rep,declined.rep);
  assert.equal(step(state,'open').rep,state.rep-1);
});

test('收市后实操斗菜赢得双倍彩头、秘方和连续两晨降价',()=>{
  const service=duelService(duelMorning(),[97,88]);
  const contest=step(service,'tick',{dt:1});
  assert.equal(contest.phase,'duel');
  assert.equal(contest.duel.brief.main,'yellowcrab');
  const night=playDuel(contest,{sequence:'bloom',season:'chili'});
  assert.equal(night.phase,'night');
  assert.equal(night.duel.status,'won');
  assert.equal(night.duel.home.job.cut,100);
  assert.equal(night.duel.home.result.fire,100);
  assert.equal(night.duel.opponent.result.profile.length,7);
  assert.ok(night.duel.player>night.duel.rival);
  assert.ok(night.recipes.some(recipe=>recipe.id==='duel-secret'));
  assert.deepEqual(hydrateSave(night).duel,night.duel);
  assert.equal(night.ledger.duelPrize,400);
  assert.equal(night.cash,service.cash-night.ledger.rent+400);
  assert.equal(night.rep,service.rep+5);
  assert.equal(night.history[0].duelPrize,400);
  assert.equal(rivalClosed(night),false);
  assert.equal(step(night,'tick',{dt:10}),night);
  let morning=step(hydrateSave(night),'next');
  for (let day=7;day<=8;day++) {
    assert.equal(morning.day,day);
    assert.equal(rivalToday(morning),null);
    assert.equal(offer(morning,'fish').qty,morning.market.fish.qty);
    assert.equal(offer(morning,'fish').benchmark,Math.floor(morning.market.fish.rival*.85));
    assert.equal(step(morning,'defend',{key:'contract'}),morning);
    assert.equal(step(morning,'defend',{key:'retain'}),morning);
    morning=step({...hydrateSave(morning),phase:'night'},'next');
  }
  assert.equal(morning.day,9);
  assert.equal(rivalClosed(morning),false);
  assert.equal(offer(morning,'fish').benchmark,morning.market.fish.rival);
  assert.equal(rivalToday({...morning,day:10}).type,'duel');
});

test('斗菜抢早起锅判生腥，白天的高分不触发彩头或歇业',()=>{
  const state=duelMorning();
  const contest=step(duelService(state,[100],[100]),'tick',{dt:1});
  const night=playDuel(contest,{miss:true});
  assert.equal(night.duel.status,'lost');
  assert.equal(night.duel.home.result.fault,'生腥');
  assert.ok(night.duel.player<night.duel.rival);
  assert.equal(night.ledger.duelPrize,0);
  assert.equal(night.rivalQuietUntil,0);
  const tie=playDuel(contest,{method:'蒸',sequence:'bloom',season:'chili'});
  assert.equal(tie.duel.player,tie.duel.rival);
  assert.equal(tie.duel.status,'lost');
  assert.equal(tie.ledger.duelPrize,0);
});

test('第六版存档保留当晨已有商情与整批成交，次日再接入斗菜周期',()=>{
  const old={...duelMorning(),version:6};
  old.market.fish.settled={qty:2,opening:56,benchmark:89};
  const state=hydrateSave(old);
  assert.equal(state.duelStart,7);
  assert.equal(rivalToday(state).type,'poach');
  assert.deepEqual(state.market.fish.settled,old.market.fish.settled);
  assert.equal(rivalToday(step({...state,phase:'night'},'next')).type,'duel');
});

const storageFor=()=>{
  const data=new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};
};
const dish=(score=93)=>({...RECIPES[0],id:'custom-44',name:'立春研味',signature:{score,day:6,guest:'office',profile:[20,30,40,50,60,70,80]}});

test('随园食单独立保存满档菜谱与两项里程碑，重开和重复研发都保留最佳记录',()=>{
  const storage=storageFor();
  const state=createGame();
  const decorated={...state,recipes:[dish(),dish(90),{...dish(82),name:'未入选'}],won:true,crownedDay:6};
  assert.ok(saveProgress(storage,state));
  const main=storage.getItem(SAVE_KEY);
  const {book,blocked}=collectCodex(storage,decorated);
  assert.equal(blocked,false);
  assert.equal(storage.getItem(SAVE_KEY),main);
  assert.equal(book.recipes.length,1);
  assert.deepEqual(book.recipes[0].signature,dish().signature);
  assert.deepEqual(book.milestones,{local:true,crowned:true});
  assert.ok(saveProgress(storage,createGame(4)));
  assert.deepEqual(collectCodex(storage,createGame(4)).book,book);
  assert.equal(collectCodex(storage,{...state,recipes:[dish(98)]}).book.recipes[0].signature.score,98);
});

test('随园食单可恢复坏 JSON，过滤坏条目，保护新版与处理写入失败',()=>{
  const storage=storageFor();
  const state={...createGame(),recipes:[dish()]};
  storage.setItem(CODEX_KEY,'{');
  assert.equal(loadCodex(storage).book.recipes.length,0);
  assert.equal(collectCodex(storage,state).book.recipes.length,1);
  const bad={...dish(),main:'not-food'};
  storage.setItem(CODEX_KEY,JSON.stringify({version:1,recipes:[null,bad,dish()],milestones:{local:'true'}}));
  assert.equal(loadCodex(storage).book.recipes.length,1);
  assert.equal(loadCodex(storage).book.milestones.local,false);
  const future='{"version":2,"unrecognized":"keep"}';
  storage.setItem(CODEX_KEY,future);
  assert.equal(collectCodex(storage,state).blocked,true);
  assert.equal(storage.getItem(CODEX_KEY),future);
  const readOnly={getItem:()=>null,setItem:()=>{throw new Error('quota');}};
  const running=collectCodex(readOnly,state);
  assert.equal(running.blocked,true);
  assert.equal(collectCodex(readOnly,createGame(),running.book).book.recipes.length,1);
});
