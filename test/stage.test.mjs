import test from 'node:test';
import assert from 'node:assert/strict';
import { dishMedallion, guestMood, guestPortrait, guestRole, methodGroup, tableQuote } from '../src/dining-art.mjs';
import { createGame, transition } from '../src/game.mjs';
import { dishTier, serviceChanges } from '../src/stage-show.mjs';
import { renderView } from '../src/views.mjs';

const step=(state,type,fields={})=>transition(state,{type,...fields}).state;

test('亲制印章留在灶景内，火候文字和进度条仍在独立控制区',()=>{
  const cooking=step(step(createGame(),'open'),'tick',{dt:8.2});
  const mastered=structuredClone(cooking);
  mastered.jobs[0].master=true;
  const html=renderView(mastered,{view:'kitchen',panels:{},pages:{},station:0});
  assert.match(html,/<span class="master-stove-seal">食神亲制<\/span><\/div><div class="stove-controls">/);
  assert.equal((html.match(/class="master-stove-seal"/g)||[]).length,1);
  assert.doesNotMatch(renderView(cooking,{view:'kitchen',panels:{},pages:{},station:0}),/master-stove-seal/);
});

test('灶具分成四组，菜碟四格与菜图索引一致',()=>{
  assert.deepEqual(['爆','炒','熘','煨','炖','蒸','烤'].map(methodGroup),
    ['wok','wok','wok','simmer','simmer','steamer','roast']);
  ['kung','grouper','smoked','lion'].forEach((image,index)=>assert.match(dishMedallion(image),new RegExp('dish-medallion pos'+index)));
  assert.deepEqual([100,92,91,83,82,69,68].map(dishTier),['heirloom','heirloom','excellent','excellent','fine','fine','miss']);
});

test('七类食客都具有独立造型与身份，候菜、奉茶和出品会改变台词',()=>{
  const baseline={status:'waiting',guest:'office',deadline:45,served:0};
  const tables=[baseline,{...baseline,guest:'gourmet'},{...baseline,guest:'wellness'},
    ...['visit','critic','signature','banquet'].map(field=>({...baseline,[field]:true}))];
  assert.deepEqual(tables.map(guestRole),['office','gourmet','wellness','visit','critic','signature','banquet']);
  assert.equal(new Set(tables.map(table=>guestPortrait(table))).size,7);
  assert.equal(new Set(tables.map(table=>tableQuote(table,[],0))).size,7);
  assert.equal(guestMood(baseline,33),'impatient');
  assert.match(tableQuote(baseline,[],33),/劳烦/);
  const tea={...baseline,teaAtCourse:0,deadline:63};
  assert.match(guestPortrait(tea),/guest-tea-steam/);
  assert.match(tableQuote(tea,[],40),/青瓷/);
  assert.match(tableQuote(tea,[{stage:'served',master:true,result:{score:94}}],40),/食神亲手/);
  assert.match(tableQuote(tea,[{stage:'served',result:{score:54}}],40),/失手/);
  assert.match(tableQuote({...tea,status:'left'},[],40),/告辞/);
});

test('演出由状态差触发一次，桌台飘字计入实际赏钱，快进跳过整批演出',()=>{
  let state=step(createGame(),'open');
  const tea=step(state,'tea',{id:state.tables[0].id});
  assert.equal(serviceChanges(state,tea,'tea').tea,true);
  assert.equal(serviceChanges(tea,tea,'tick').tea,false);
  state=step(tea,'tick',{dt:8.2});
  assert.equal(serviceChanges(tea,state,'tick').firing.length,1);
  const master=structuredClone(state);
  master.jobs[0].master=true;
  assert.equal(serviceChanges(state,master,'master').mastered.length,1);
  const plated=step(master,'tick',{dt:8.5});
  const first=serviceChanges(master,plated,'tick');
  assert.equal(first.served.length,1);
  assert.equal(dishTier(first.served[0].result.score),'excellent');
  const paid=step(plated,'tick',{dt:21});
  const end=serviceChanges(plated,paid,'tick');
  assert.equal(end.settled[0].status,'paid');
  assert.equal(end.takings,paid.ledger.sales+paid.ledger.tips);
  assert.equal(serviceChanges(paid,paid,'tick').served.length,0);
  assert.equal(serviceChanges(plated,step(plated,'fast-forward'),'fast-forward'),null);
});
