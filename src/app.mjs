import { createAudio } from './audio.mjs';
import { CODEX_KEY, collectCodex } from './codex.mjs';
import { controlKey, restoreControlFocus } from './focus.mjs';
import { createGame, readingMenu, transition } from './game.mjs';
import { loadProgress, saveProgress, SAVE_KEY } from './save.mjs';
import { navigateWorkspace, servicePause, workspaceFor } from './workspace.mjs';
import { methodGroup } from './dining-art.mjs';
import { createStageShow, serviceChanges } from './stage-show.mjs';
import { houseTier } from './house-art.mjs';
import { applyLabPreset, tastingNote } from './lab-guide.mjs';
import { codexContents, desk, dialogContents, drawCodex, drawLab, drawShowcase, formatTime, labTrialContents, liveFields, orderPageSize, rail, renderView, showServiceNotice, starterDraft, top, updateBanquetPreview, workTables } from './views.mjs';

const root=document.querySelector('#view');
const topbar=document.querySelector('#topbar');
const sidebar=document.querySelector('#rail');
const journal=document.querySelector('#desk');
const dialog=document.querySelector('#dialog');
const toast=document.querySelector('#toast');

let storage;
try { storage=window.localStorage; } catch { /* Play remains available in memory. */ }
const loaded=loadProgress(storage);
let state=loaded.state;
const archive=collectCodex(storage,state);
const audio=createAudio();
const stageShow=createStageShow(document.querySelector('#stage-fx'),root);
const viewport=()=>({
  small:innerWidth<=800||(innerWidth<=950&&innerHeight<540),
  short:innerHeight<760,
  low:innerHeight<=680,
  tiny:innerHeight<515||(innerWidth<=350&&innerHeight<600),
  wideShort:innerWidth>=600&&innerHeight<515,
});
const ui={
  ...workspaceFor(state.phase,true),target:null,guest:'office',draft:starterDraft(),
  sound:false,storageBlocked:loaded.blocked,table:null,station:0,panels:{},pages:{},
  codexBook:archive.book,codexBlocked:archive.blocked,...viewport(),
};
if (state.trial) ui.view='lab';
if (state.phase==='duel'&&!state.duel.player) ui.hold=null;
let toastTimer;
let saveAt=0;
let lastTick=performance.now();
let soundBusy=false;
let dryStoves=new Set();
let labRevealTimer;
let labTrial;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

function showToast(message,duration=4200) {
  clearTimeout(toastTimer);
  toast.textContent=message;
  toast.hidden=false;
  toastTimer=setTimeout(()=>{toast.hidden=true;},duration);
}
function persist() {
  if (ui.storageBlocked) return;
  saveAt=performance.now();
  if (saveProgress(storage,state)) return;
  ui.storageBlocked=true;
  const indicator=document.querySelector('#save-state');
  if (indicator) indicator.textContent='存档暂不可写';
  showToast('本浏览器当前无法写入存档。本页内仍可继续经营。');
}
function playIsRunning() {
  if (dialog.open||document.hidden||ui.hold) return false;
  if (state.phase==='duel') return !!state.duel.player;
  if (state.phase==='morning') return !!state.trial&&ui.view==='lab';
  return state.phase==='service'&&!servicePause(state.phase,ui);
}
function syncAudio() {
  const running=playIsRunning();
  root.toggleAttribute('data-kitchen-paused',!running);
  stageShow.pause(state.phase==='service'&&!running);
  audio.ambience(running&&state.tables.some(t=>t.status==='waiting'));
}
function updateKitchen() {
  const alerts=liveFields(state,root);
  if (!playIsRunning()||!ui.sound) return;
  for (const id of alerts) if (!dryStoves.has(id)) audio.play('dry-pan');
  dryStoves=new Set(alerts);
}
function ensureSelection() {
  const tables=workTables(state);
  const current=tables.find(table=>table.id===ui.table);
  if (!tables.some(table=>table.id===ui.target&&table.status==='waiting')) ui.target=null;
  if (!current||(current.status!=='waiting'&&tables[0]?.status==='waiting'&&!ui.target)) ui.table=tables[0]?.id??null;
}
function selectTable(id) {
  ui.target=state.tables.find(table=>table.id===id&&table.status==='waiting')?.id??null;
  if (id) {
    ui.table=id;
    ui.pages['table-queue']=Math.floor(workTables(state).findIndex(table=>table.id===id)/orderPageSize(ui));
  }
  redraw();
}
function redraw() {
  const active=document.activeElement;
  const focusKey=controlKey(active);
  const changedWorkspace=root.dataset.workspace!==ui.view;
  document.body.dataset.houseTier=houseTier(state);
  root.dataset.workspace=ui.view;
  root.toggleAttribute('data-live',ui.view==='kitchen'&&state.phase==='service');
  root.toggleAttribute('data-service-away',showServiceNotice(state,ui));
  root.toggleAttribute('data-small',ui.small);
  topbar.innerHTML=top(state,ui);
  sidebar.innerHTML=rail(state,ui);
  journal.innerHTML=desk(state,ui);
  root.innerHTML=renderView(state,ui);
  if (changedWorkspace) root.scrollTo({top:0,behavior:'instant'});
  if (dialog.open&&dialog.dataset.kind==='desk-dialog') dialog.innerHTML=desk(state,ui,true);
  if (dialog.open&&dialog.dataset.kind==='codex') {
    const filtering=active?.id==='codex-region';
    dialog.innerHTML=codexContents(ui);
    drawCodex(dialog,ui);
    if (filtering) dialog.querySelector('#codex-region').focus({preventScroll:true});
  }
  if (active?.id==='manager-table') root.querySelector('#manager-table')?.focus({preventScroll:true});
  drawLab(root,ui,state);
  updateKitchen();
  restoreControlFocus(active,focusKey,dialog.open?dialog:document);
}
const changeStamp = s => [s.phase,houseTier(s),s.arrivals,s.jobs.map(j=>j.id+':'+j.stage+':'+(j.passUntil||0)).join(','),
  s.tables.map(table=>table.status+':'+readingMenu(s,table)).join(','),s.notes[0]?.text,
  !!s.trial,s.duel?.player?.job?.stage,s.duel?.rival?.job?.stage].join('|');

function updateCodex() {
  const archive=collectCodex(storage,state,ui.codexBook);
  ui.codexBook=archive.book;
  ui.codexBlocked=archive.blocked;
}
function apply(action) {
  const previous=state;
  const wasRunning=playIsRunning();
  const {state:next,sound,message,tasting}=transition(state,action);
  state=next;
  if (state===previous) {
    if(message) showToast(message);
    return false;
  }
  if (['fast-forward','open','next'].includes(action.type)) stageShow.clear();
  if (action.type!=='tick'||state.phase!==previous.phase||state.crownedDay!==previous.crownedDay||performance.now()-saveAt>=1000) persist();
  if (state.phase!==previous.phase) {
    Object.assign(ui,workspaceFor(state.phase));
    audio.reset();
    dryStoves.clear();
    if (dialog.open) dialog.close();
    if (state.phase==='service') Object.assign(ui,{table:null,target:null,station:0});
    if (state.phase==='night') ui.panels.ledger=['won','lost'].includes(state.duel?.status)?'duel':'overview';
    if (state.phase==='morning') ui.pages={};
  }
  if (tasting) {
    const {recipe,sample,guest}=tasting;
    labTrial={recipe,report:{sample,advice:tastingNote(recipe,sample,guest),style:'实测火候 '+sample.fire+' 分'}};
    ui.draft=recipe.signature?starterDraft():{...recipe};
    ui.labPreset=null;
  }
  if (tasting?.recipe.signature||state.won!==previous.won||state.crownedDay!==previous.crownedDay) updateCodex();
  ensureSelection();
  if (action.type!=='tick'||changeStamp(previous)!==changeStamp(state)) redraw();
  if (['bid-step','retail'].includes(action.type)&&state.ledger.purchases>previous.ledger.purchases) {
    stageShow.purchase(action.key,state.ledger.purchases-previous.ledger.purchases);
  }
  if (wasRunning) {
    const changes=serviceChanges(previous,state,action.type);
    if (changes) {
      if (changes.focus||changes.served.length||changes.mastered.length||changes.sparked.length||changes.settled.length||changes.milestones.length) stageShow.show(changes,state);
      const cues=changes.firing.map(job=>['simmer','steamer'].includes(methodGroup(state.recipes.find(recipe=>recipe.id===job.recipe).method))?'simmer':'sizzle');
      for (const job of changes.served) cues.push(job.result.score>=92?'plate-gold':'serve');
      for (const table of changes.settled) cues.push(table.status==='paid'?'coin':'knock');
      if (changes.mastered.length) cues.push('master');
      if (changes.sparked.length) cues.push('spark');
      if (changes.encounters.length) cues.push('encounter');
      if (changes.milestones.length) cues.push('combo');
      if (changes.tea) cues.push('tea');
      audio.scene(cues);
    }
  }
  if (!tasting&&!['tea','fast-forward'].includes(action.type)) audio.play(sound);
  syncAudio();
  if (state.crownedDay!==previous.crownedDay) dialogOpen('honor');
  else if (tasting) showLabTrial();
  else if (message) showToast(message);
  return true;
}
function finishLabTrial() {
  clearTimeout(labRevealTimer);
  if (!labTrial) return;
  const recipe=labTrial.recipe;
  audio.play('lab-reveal');
  dialogOpen(recipe.signature?'showcase':'lab-feedback',recipe.id);
  labTrial=null;
}
function showLabTrial() {
  if (reducedMotion.matches) {
    finishLabTrial();
    return;
  }
  const group=methodGroup(labTrial.recipe.method);
  audio.play(group==='simmer'||group==='steamer'?'simmer':'sizzle');
  dialogOpen('lab-reveal');
  labRevealTimer=setTimeout(finishLabTrial,950);
}
reducedMotion.addEventListener('change',event=>{
  if (event.matches&&dialog.open&&dialog.dataset.kind==='lab-reveal') finishLabTrial();
});
function dialogOpen(kind,key) {
  const contents=kind==='desk-dialog'?desk(state,ui,true):
    kind==='codex'?codexContents(ui):
    (kind==='lab-reveal'||kind==='lab-feedback')&&labTrial?labTrialContents(kind,labTrial):dialogContents(kind,state,key);
  if (!contents) return;
  dialog.dataset.kind=kind;
  dialog.dataset.showcaseView='art';
  dialog.classList.toggle('showcase-dialog',kind==='showcase');
  dialog.classList.toggle('codex-dialog',kind==='codex');
  dialog.innerHTML=contents;
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector('[autofocus]')?.focus({preventScroll:true});
  if (kind==='showcase') drawShowcase(dialog,state.recipes.find(r=>r.id===key));
  if (kind==='codex') drawCodex(dialog,ui);
  syncAudio();
}
function navigate(view) {
  if (state.phase==='duel') return;
  const from=ui.view;
  if (dialog.open) dialog.close();
  if (state.phase==='service'&&from==='kitchen'&&view!=='kitchen') persist();
  Object.assign(ui,navigateWorkspace(ui,view));
  lastTick=performance.now();
  redraw();
  root.focus({preventScroll:true});
  syncAudio();
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-action]');
  if (!button) return;
  const {action,key,role,panel,index,move,heat}=button.dataset;
  switch(action) {
    case 'nav': navigate(key); return;
    case 'return-kitchen': navigate('kitchen'); return;
    case 'ledger-room':
    case 'ledger-duel':
    case 'ledger-news':
      ui.panels.ledger=action.slice('ledger-'.length);
      navigate('ledger');
      return;
    case 'panel':
      ui.panels[key]=panel;
      redraw();
      return;
    case 'page':
      ui.pages[key]=Number(index);
      redraw();
      return;
    case 'station':
      ui.station=Number(key);
      redraw();
      return;
    case 'table': selectTable(key); return;
    case 'lab-preset':
      ui.draft=applyLabPreset(ui.draft,key);
      ui.labPreset=key;
      redraw();
      return;
    case 'lab-skip':
      if (dialog.dataset.kind==='lab-reveal') finishLabTrial();
      return;
    case 'showcase-pane':
      dialog.dataset.showcaseView=key;
      for (const item of dialog.querySelectorAll('[data-action="showcase-pane"]')) {
        const active=item.dataset.key===key;
        item.setAttribute('aria-pressed',active);
        item.classList.toggle('active',active);
        item.classList.toggle('ghost',!active);
      }
      return;
    case 'restart-now':
      if (ui.storageBlocked) {
        dialog.close();
        showToast('存档当前不可写。请刷新本页后再重开酒楼。');
        return;
      }
      state=createGame(state.seed);
      stageShow.clear();
      Object.assign(ui,workspaceFor(state.phase),{target:null,draft:starterDraft(),labPreset:null,compareSignature:false,table:null,station:0,panels:{},pages:{}});
      dialog.close();
      audio.reset();
      dryStoves.clear();
      persist();redraw();syncAudio();
      showToast('酒楼重新开张。');
      return;
    case 'restart':
    case 'help':
    case 'codex':
    case 'desk-dialog':
    case 'showcase':
    case 'honor':
    case 'banquet-dialog':
    case 'bid-dialog':
    case 'retail-dialog': dialogOpen(action,key);return;
    case 'dismiss': dialog.close();return;
    case 'bid-drop':
      if (apply({type:'bid-step',key,move:'drop'})) dialog.close();
      return;
    case 'pause':
      ui.hold=ui.hold?null:'manual';
      lastTick=performance.now();
      redraw();syncAudio();return;
    case 'sound':
      if (soundBusy) return;
      soundBusy=true;
      ui.sound=await audio.setEnabled(!ui.sound);
      soundBusy=false;
      redraw();syncAudio();
      if(ui.sound) audio.play('bell');
      return;
    default:
      if (['focus','rush','tea','chop','stove-heat','toss','pour','pull','fast-pass','gift-tea','apologize','trial-step','duel-step'].includes(action)&&!playIsRunning()) {
        showToast('请先继续当前场次。');
        return;
      }
      apply({type:action,key,id:key,role,speed:Number(key),move,heat:Number(heat)});
  }
});
dialog.addEventListener('close',()=>{
  lastTick=performance.now();
  if (!dialog.open) {
    dialog.classList.remove('showcase-dialog','codex-dialog');
    if (dialog.dataset.kind==='lab-reveal') {
      clearTimeout(labRevealTimer);
      labTrial=null;
    }
  }
  syncAudio();
});
document.addEventListener('submit',event=>{
  const form=event.target;
  if (!form.dataset.form) return;
  event.preventDefault();
  const data=new FormData(form);
  const type=form.dataset.form,key=form.dataset.key;
  if (type==='research') {
    if (!dialog.open) {
      lastTick=performance.now();
      apply({type,recipe:ui.draft,guest:ui.guest});
    }
  }
  else if (type==='duel-start') {
    lastTick=performance.now();
    apply({type,method:data.get('method'),season:data.get('season'),sequence:data.get('sequence')});
  }
  else if (type==='recommend') {
    if(playIsRunning()) apply({type,id:key,recipe:data.get('recipe')});
  }
  else if (type==='bid-step') {
    if(apply({type,key,bid:data.get('value'),move:event.submitter?.value??'raise'})) {
      if(state.market[key].status==='open') dialogOpen('bid-dialog',key);
      else dialog.close();
    }
  }
  else if (type==='price') apply({type,id:key,price:data.get('price')});
  else if (type==='book-banquet') {
    if (apply({type,key,menu:data.getAll('dish')})) dialog.close();
  }
  else if (apply({type,key,bid:data.get('value'),qty:data.get('value')})) dialog.close();
});
document.addEventListener('keydown',event=>{
  if(event.code!=='Space'||event.repeat||event.target.closest('input,button,select,textarea,[contenteditable]')||!playIsRunning()) return;
  const prep=state.jobs.find(job=>job.stage==='prep');
  if(state.phase==='service'&&prep) apply({type:'chop',id:prep.id});
  else if(state.phase==='duel'&&state.duel.player?.job.stage==='prep') apply({type:'duel-step',move:'chop'});
  else return;
  event.preventDefault();
});
dialog.addEventListener('change',event=>{
  if (event.target.id==='codex-region') {
    ui.codexRegion=event.target.value;
    ui.pages.codex=0;
    redraw();
    return;
  }
  const form=event.target.form;
  if (form?.dataset.form==='book-banquet') updateBanquetPreview(state,form);
});
root.addEventListener('input',event=>{
  const input=event.target;
  if(input.id==='guest-profile') ui.guest=input.value;
  else if(input.id==='lab-compare') ui.compareSignature=input.checked;
  else if(input.form?.id==='research') {
    ui.draft[input.name]=input.type==='checkbox'?input.checked:input.value;
    if (!['name','price','enabled'].includes(input.name)&&ui.labPreset) {
      const active=root.querySelector('[data-action="lab-preset"][aria-pressed="true"]');
      active?.setAttribute('aria-pressed','false');
      active?.classList.replace('active','ghost');
      ui.labPreset=null;
    }
  }
  else return;
  drawLab(root,ui,state);
});
root.addEventListener('change',event=>{
  if (event.target.id==='manager-table') selectTable(event.target.value);
});
document.addEventListener('visibilitychange',()=>{
  lastTick=performance.now();
  if (document.hidden) persist();
  syncAudio();
});
window.addEventListener('pagehide',persist);
window.addEventListener('storage',event=>{
  if (event.key===CODEX_KEY) {
    updateCodex();
    if (dialog.open&&dialog.dataset.kind==='codex') redraw();
    return;
  }
  if (event.key!==SAVE_KEY||!event.newValue||event.newValue===JSON.stringify(state)) return;
  ui.storageBlocked=true;
  if (state.phase==='service'||state.phase==='duel'||state.trial) ui.hold='storage';
  redraw();syncAudio();
  showToast('另一标签页已更新存档。刷新后可接手最新进度。');
});
window.addEventListener('resize',()=>{
  const dimensions=viewport();
  if (Object.keys(dimensions).every(key=>dimensions[key]===ui[key])) return;
  Object.assign(ui,dimensions);
  if ((!ui.small||!ui.low)&&ui.panels.kitchen==='bench') ui.panels.kitchen='work';
  redraw();
});
ensureSelection();
redraw();
syncAudio();
if(loaded.blocked) showToast('存档暂不可写。本页内仍可继续经营。');
setInterval(()=>{
  const now=performance.now();
  const delta=Math.min(.5,(now-lastTick)/1000);
  lastTick=now;
  if(!playIsRunning()) return;
  apply({type:'tick',dt:delta});
  document.querySelector('#clock').textContent=formatTime(state);
  updateKitchen();
  const craftJobs=state.phase==='duel'?[state.duel.player.job,state.duel.rival.job]:state.trial?[state.trial.job]:state.jobs;
  audio.bed(craftJobs);
},45);
