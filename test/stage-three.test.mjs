import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, transition } from '../src/game.mjs';
import { houseTier } from '../src/house-art.mjs';
import { LAB_PRESETS, applyLabPreset, previewLab, tastingNote } from '../src/lab-guide.mjs';
import { flavor, quality, withdraw } from '../src/model.mjs';
import { trialResult } from '../test-support/cook.mjs';
import { labTrialContents, renderView, starterDraft, top } from '../src/views.mjs';

const step=(state,type,fields={})=>transition(state,{type,...fields}).state;
const baseUI={view:'kitchen',panels:{},pages:{},station:0,draft:starterDraft(),guest:'office'};

test('试味前只给模糊风味带，投料工艺改变真实风味',()=>{
  const draft=starterDraft();
  for (const preset of Object.keys(LAB_PRESETS)) {
    const recipe=applyLabPreset(draft,preset);
    const report=previewLab(recipe,1,'office');
    assert.deepEqual(Object.keys(report).sort(),['guest','hint','profile','target']);
    assert.deepEqual(report.profile,flavor(recipe,{day:1}).map(value=>Math.round(value/20)*20));
  }
  assert.ok(flavor({...draft,sequence:'edge'})[2]>flavor({...draft,sequence:'bloom'})[2]);
  assert.ok(flavor({...draft,sequence:'glaze'})[4]>flavor({...draft,sequence:'edge'})[4]);
  assert.doesNotMatch(renderView(createGame(),{...baseUI,view:'lab'}),/预计 .*分|差 .*分|契合 \d/);
});

test('四组预设保留菜名和挂牌偏好，试烹反馈沿用实际用料鲜度与原结算',()=>{
  const initial=createGame();
  const draft={...starterDraft(),name:'试味金签',price:52,enabled:false};
  for (const key of Object.keys(LAB_PRESETS)) {
    const applied=applyLabPreset(draft,key);
    assert.equal(applied.name,draft.name);
    assert.equal(applied.price,52);
    assert.equal(applied.enabled,false);
    assert.notEqual(applied,draft);
  }
  const recipe=applyLabPreset(draft,'glaze');
  const supplies=withdraw(initial.stock,recipe,initial.day,initial.elapsed,initial.rotation);
  assert.equal(initial.cash,680);
  const started=step(initial,'research',{recipe,guest:'office'});
  assert.equal(started.cash,664);
  assert.equal(started.recipes.length,initial.recipes.length);
  const {tasting}=trialResult(initial,{recipe,guest:'office'});
  const {sample}=tasting;
  const expected=quality(recipe,{day:1,freshness:supplies.freshness,cut:95,fire:100,plate:96},'office');
  assert.equal(sample.score,expected.score);
  assert.deepEqual(sample.profile,expected.profile);
  const report={sample,advice:tastingNote(recipe,sample,'office')};
  assert.match(labTrialContents('lab-reveal',{recipe,report}),/trial-lid[\s\S]*trial-score/);
  assert.match(labTrialContents('lab-feedback',{recipe,report}),/距绝味入榜还差 \d+ 分/);
});

test('四阶酒楼按荣誉优先级输出门匾、宫灯、雕饰与御赐印',()=>{
  const initial=step(createGame(),'open');
  const states=[initial,{...initial,gold:true},{...initial,expanded:true},{...initial,expanded:true,crownedDay:1}];
  assert.deepEqual(states.map(houseTier),['humble','gold','grand','imperial']);
  assert.doesNotMatch(top(states[0],baseUI),/house-brand/);
  assert.match(top(states[1],baseUI),/house-plaque[^>]*aria-label="金字招牌"/);
  assert.match(top(states[2],baseUI),/house-cloud-corner/);
  assert.match(top(states[3],baseUI),/house-imperial-seal/);
  assert.doesNotMatch(renderView(states[0],baseUI),/house-banner/);
  assert.match(renderView(states[1],baseUI),/house-banner-gold/);
  assert.match(renderView(states[2],baseUI),/house-banner-grand[\s\S]*house-lantern/);
  assert.match(renderView(states[3],baseUI),/house-banner-imperial[\s\S]*house-dragon/);
});

test('双盘揭榜只取已结席的已上桌菜，空炉单可用本楼瓷印兜底',()=>{
  const state={...createGame(),day:6,phase:'night',
    duel:{status:'won',player:94,rival:90},
    tables:[{id:'paid',status:'paid'},{id:'walked',status:'left'}],
    jobs:[{table:'paid',recipe:'grouper',stage:'served',result:{score:94}},
      {table:'walked',recipe:'smoked',stage:'served',result:{score:100}},
      {table:'paid',recipe:'kung',stage:'plate',result:{score:99}}],
  };
  const ui={...baseUI,view:'ledger',panels:{ledger:'duel'}};
  const html=renderView(state,ui);
  assert.match(html,/暗标打擂台/);
  assert.match(html,/dish-medallion pos1[\s\S]*清蒸东星斑[\s\S]*94/);
  assert.doesNotMatch(html,/葱香熏鸡|宫保鸡丁/);
  assert.match(html,/闭门整顿二日[\s\S]*¥400[\s\S]*15%/);
  const fallback=renderView({...state,jobs:[],duel:{status:'lost',player:89,rival:90}},ui);
  assert.match(fallback,/本楼名馔[\s\S]*惜败[\s\S]*90[\s\S]*押注/);
  assert.doesNotMatch(fallback,/闭门整顿二日|dish-medallion/);
});
