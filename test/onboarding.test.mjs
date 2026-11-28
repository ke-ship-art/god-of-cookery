import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, transition } from '../src/game.mjs';
import { dialogContents, renderView, starterDraft } from '../src/views.mjs';
import { navigateWorkspace, servicePause, workspaceFor } from '../src/workspace.mjs';

const live=()=>transition(createGame(),{type:'open'}).state;
const context=(view='kitchen',fields={})=>({
  view,hold:null,panels:{},pages:{},draft:starterDraft(),guest:'office',station:0,...fields,
});

test('营业中清晨功能说明开放时间，早市海报显示时辰与返回入口',()=>{
  const state=transition(live(),{type:'tick',dt:5}).state;
  const labels={market:'采买与竞价',menu:'调价与挂牌',lab:'试菜定谱',staff:'招募与排班',ledger:'扩建、接帖与商战应对'};
  for (const [view,label] of Object.entries(labels)) {
    const ui=context(view,{panels:{ledger:'room'}});
    const html=renderView(state,ui);
    assert.ok(html.startsWith('<aside class="service-notice"'));
    assert.ok(html.includes(label+'请于清晨 05:00 开堂前进行。'));
    assert.match(html,/data-action="return-kitchen"[^>]*>回到营业界面/);
    assert.doesNotMatch(renderView(createGame(),ui),/service-notice/);
  }
  const market=renderView(state,context('market'));
  assert.match(market,/10:22 · 营业进行中/);
  assert.match(market,/<h1>早市已闭市<\/h1>/);
  assert.match(market,/class="btn primary" data-action="return-kitchen"[^>]*>回大堂看营业/);
  assert.doesNotMatch(market,/五更赴市|data-action="open"/);
  assert.doesNotMatch(renderView(state,context('ledger')),/service-notice/);
});

test('切页暂停可自动解开，手动和读档暂停在返回后保留',()=>{
  const started=workspaceFor('service');
  assert.equal(servicePause('service',started),null);
  const market=navigateWorkspace(started,'market');
  assert.equal(servicePause('service',market),'away');
  assert.equal(servicePause('service',navigateWorkspace(market,'kitchen')),null);
  for (const [reason,ui] of [['manual',{...started,hold:'manual'}],['restored',workspaceFor('service',true)]]) {
    const side=navigateWorkspace(ui,'staff');
    assert.equal(servicePause('service',navigateWorkspace(side,'kitchen')),reason);
  }
  assert.equal(servicePause('night',market),null);
});

test('后厨保留倍速与帮厨备援，暂停时冻结新实操入口',()=>{
  const state=live();
  const html=renderView(state,context());
  assert.match(html,/老铺帮厨/);
  assert.match(html,/一键快进收市/);
  assert.match(html,/食神入神/);
  assert.match(html,/主厨力荐/);
  assert.match(html,/加急此桌/);
  assert.match(html,/奉茶安抚/);
  assert.doesNotMatch(html,/data-action="(?:prep|cut|cook|lift|plate|heat)"|落刀|抢传/);
  const halted=renderView(state,context('kitchen',{hold:'restored'}));
  assert.match(halted,/营业已暂停/);
  assert.match(halted,/class="btn primary" data-action="pause"[^>]*>继续营业/);
  assert.match(halted,/data-action="focus"[^>]* disabled/);
  const cooking=transition(state,{type:'tick',dt:9}).state;
  assert.match(renderView(cooking,context()),/data-action="stove-heat"[^>]*[\s\S]*data-action="toss"/);
  assert.match(renderView(cooking,context('kitchen',{hold:'manual'})),/data-action="pull"[^>]* disabled/);
  assert.doesNotMatch(dialogContents('help',state),/落刀|空格|Q \/ W/);
});
