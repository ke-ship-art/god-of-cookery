import test from 'node:test';
import assert from 'node:assert/strict';
import { GOODS } from '../src/data.mjs';
import { guestPortrait, guestRole, tableQuote } from '../src/dining-art.mjs';
import { createGame, recipeFor, transition, VERSION } from '../src/game.mjs';
import { quality } from '../src/model.mjs';
import { hydrateSave } from '../src/save.mjs';
import { ENCOUNTERS, encounterFor } from '../src/service-events.mjs';
import { serviceChanges } from '../src/stage-show.mjs';
import { renderView } from '../src/views.mjs';

const step=(state,type,fields={})=>transition(state,{type,...fields}).state;
const roundTrip=state=>hydrateSave(JSON.parse(JSON.stringify(state)));
const open=()=>step(createGame(),'open');
const morningTwo=()=>step(step(open(),'fast-forward'),'next');
const kitchen={view:'kitchen',panels:{},pages:{},station:0};

test('颠勺要猛火且热锅，三次上限和连颠增益可存盘',()=>{
  const before=step(open(),'tick',{dt:8.2});
  const id=before.jobs[0].id;
  const heat=step(before,'stove-heat',{id,heat:3});
  const early=step(heat,'toss',{id});
  assert.equal(early.jobs[0].toss.boost,0);
  assert.ok(early.jobs[0].scorch>heat.jobs[0].scorch);
  const ready=step(heat,'tick',{dt:2.8});
  assert.match(renderView(ready,kitchen),/颠勺/);
  const paused=renderView(ready,{...kitchen,hold:'manual'});
  assert.match(paused,/data-action="toss"[^>]* disabled/);
  const touched=step(ready,'toss',{id});
  assert.equal(touched.jobs[0].sparked,true);
  assert.deepEqual(touched.jobs[0].toss,{timing:'clean',boost:7});
  assert.equal(step(touched,'toss',{id}),touched);
  let third=touched;
  for(let i=0;i<2;i++) third=step(step(third,'tick',{dt:.4}),'toss',{id});
  assert.equal(third.jobs[0].toss.boost,21);
  assert.equal(step(step(third,'tick',{dt:.4}),'toss',{id}).jobs[0].tosses,3);
  assert.deepEqual(roundTrip(third),third);
  assert.equal(serviceChanges(ready,touched,'toss').sparked.length,1);
  const plain=step(before,'fast-forward');
  const pull=step(step(third,'tick',{dt:1.4}),'pull',{id});
  const improved=step(step(pull,'fast-pass',{id}),'fast-forward');
  assert.equal(plain.ledger.tables,4);
  assert.equal(plain.ledger.walkouts,0);
  assert.equal(plain.jobs[0].sparked,undefined);
  assert.ok(improved.jobs[0].result.profile[6]>plain.jobs[0].result.profile[6]);
});

test('既有 v8 档案自动补齐连旺字段，排除坏数据，又能完整留存新的营业进度',()=>{
  const state=open();
  assert.equal(VERSION,9);
  const old={...structuredClone(state),version:8};
  delete old.streak;
  assert.deepEqual(roundTrip(old),state);
  assert.equal(roundTrip({...state,streak:-3}).streak,0);
  assert.equal(roundTrip({...state,streak:1.5}).streak,0);
  const night=step(state,'fast-forward');
  assert.ok(night.streak>=3);
  assert.deepEqual(roundTrip(night),night);
  assert.equal(step(night,'next').streak,0);
});

test('奇遇从次日第二桌起出现，保持四桌和倍速快进等价，不占用暗访或挑刺桌',()=>{
  const dayOne=step(open(),'fast-forward');
  assert.equal(dayOne.ledger.tables,4);
  assert.ok(dayOne.tables.every(table=>!table.encounter));
  const morning=morningTwo();
  assert.equal(encounterFor(morning,0),null);
  assert.equal(encounterFor(morning,1),'connoisseur');
  const opened=step(morning,'open');
  const final=step(opened,'fast-forward');
  assert.equal(final.tables.length,4);
  assert.equal(final.tables.filter(table=>table.encounter).length,1);
  assert.equal(final.tables[1].encounter,'connoisseur');
  assert.deepEqual(roundTrip(final),final);
  for (const speed of [1,2,4]) {
    let played=step(opened,'speed',{speed});
    for (let i=0;i<450&&played.phase==='service';i++) played=step(played,'tick',{dt:.45});
    assert.deepEqual(played,{...final,speed});
  }
  const dayFour={...morning,day:4,stock:Object.keys(GOODS).map(good=>({good,qty:20,initial:100,day:4,cost:0}))};
  const special=step(step(dayFour,'open'),'fast-forward').tables;
  for (const key of ['visit','critic']) assert.ok(special.some(table=>table[key]&&!table.encounter));
  const quietGold=step(step({...dayFour,pace:'quiet',gold:true},'open'),'fast-forward');
  assert.equal(quietGold.tables.length,4);
  assert.equal(quietGold.tables.at(-1).encounter,undefined);
});

function readyTable(fire=90,streak=0,encounter) {
  const running=step(morningTwo(),'open');
  Object.assign(running,{elapsed:11,streak,closing:true});
  const table=running.tables[0];
  table.number=2;
  if (encounter) table.encounter=encounter;
  const job=running.jobs[0];
  running.jobs=[job];
  Object.assign(job,{stage:'plate',fire,cut:95,fresh:100,heldAt:8,passUntil:11.2,passer:null});
  return running;
}

test('三类奇遇只在达标结席后结算，赏银、声望与入库批次都准确',()=>{
  const ordinary=step(readyTable(),'tick',{dt:.2});
  for (const kind of Object.keys(ENCOUNTERS)) {
    const input=readyTable(90,0,kind);
    const result=step(input,'tick',{dt:.2});
    const table=result.tables[0];
    assert.equal(table.encounterMet,true);
    assert.equal(serviceChanges(input,result,'tick').encounters.length,1);
    assert.match(guestPortrait(table),new RegExp('data-role="'+kind+'"'));
    assert.equal(guestRole({...table,visit:true}),'visit');
    assert.notEqual(tableQuote(table,result.jobs,result.elapsed),tableQuote({...table,encounterMet:false},result.jobs,result.elapsed));
    if (kind==='forager') {
      assert.deepEqual(result.stock.at(-1),{good:table.encounterGift,qty:1,initial:98,cost:0,day:2});
      assert.equal(result.ledger.tips,ordinary.ledger.tips);
    } else {
      assert.equal(result.ledger.tips-ordinary.ledger.tips,ENCOUNTERS[kind].pay);
      assert.equal(result.rep-ordinary.rep,ENCOUNTERS[kind].rep);
    }
    assert.equal(step(readyTable(25,0,kind),'tick',{dt:.2}).tables[0].encounterMet,undefined);
    assert.deepEqual(roundTrip(result),result);
  }
});

test('旺火只奖励满意结席，保留佳肴连旺、原始成色和退席归零规则',()=>{
  const initial=readyTable(90,2);
  const hot=step(initial,'tick',{dt:.2});
  const expected=quality(recipeFor(hot,hot.jobs[0]),{day:2,fire:90,cut:95,freshness:100,plate:90},'office');
  assert.deepEqual(hot.jobs[0].result,expected);
  assert.equal(hot.streak,3);
  assert.equal(hot.tables[0].streakTip,12);
  assert.equal(hot.ledger.tips-step(readyTable(90,0),'tick',{dt:.2}).ledger.tips,12);
  assert.deepEqual(serviceChanges(initial,hot,'tick').milestones,[3]);
  for (const mark of [5,8]) {
    const before=readyTable(90,mark-1);
    before.closing=false;
    const after=step(before,'tick',{dt:.2});
    assert.deepEqual(serviceChanges(before,after,'tick').milestones,[mark]);
    assert.deepEqual(serviceChanges(after,after,'tick').milestones,[]);
  }
  assert.equal(step(readyTable(90,9),'tick',{dt:.2}).tables[0].streakTip,25);
  const good=step(readyTable(25,4),'tick',{dt:.2});
  assert.equal(good.streak,4);
  assert.equal(good.tables[0].streakTip,undefined);
  assert.equal(step(readyTable(0,4),'tick',{dt:.2}).streak,0);
  const running=readyTable(90,4);
  running.tables[0].deadline=11.1;
  const walkout=step(running,'tick',{dt:.2});
  assert.equal(walkout.tables[0].status,'left');
  assert.equal(walkout.streak,0);
});
