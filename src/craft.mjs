import { METHODS } from './data.mjs';
import { clamp, fireCutoff, fireFault, fireRates, fireScore, integrateFire, mean, round } from './model.mjs';

export const CRAFT_CLOCK=40;
export const moment = (now,dt) => round(now+dt,8);

export function chopCue(job,recipe,now,focused=false) {
  const count=METHODS[recipe.method].chops;
  const done=job.cuts?.length??0;
  const period=(['fish','autumncrab','yellowcrab','tofu'].includes(done%2?recipe.side:recipe.main)?1.32:1.04);
  const wave=Math.max(0,now-job.at)/period%1;
  return {count,done,point:1-Math.abs(2*wave-1),target:[.62,.45,.73][done%3],width:focused?.18:.085};
}

export function chop(job,recipe,now,focused=false) {
  if (job.stage!=='prep'||now-(job.lastCut??-Infinity)<.21) return null;
  const cue=chopCue(job,recipe,now,focused);
  const precise=Math.abs(cue.point-cue.target)<=cue.width;
  job.lastCut=now;
  (job.cuts??=[]).push(precise?100:54);
  if (precise&&Number.isFinite(job.until)) job.until=moment(now,Math.max(.32,(job.until-now)*.62));
  if (job.cuts.length>=cue.count) Object.assign(job,{stage:'ready',cut:round(mean(job.cuts))});
  return precise?'玉脍细切 · 满刀':'切偏 · 切相受损';
}

export function beginManual(job,recipe,now) {
  Object.assign(job,{stage:'cook',manual:true,heat:METHODS[recipe.method].water?3:2,dose:0,scorch:0});
  armFire(job,METHODS[recipe.method],now);
}

export function armFire(job,method,now) {
  job.fireDeadline??=moment(now,CRAFT_CLOCK);
  const horizon=Math.max(0,job.fireDeadline-now);
  if (fireCutoff(integrateFire(job,horizon,method),method)) {
    let low=0,high=horizon;
    for (let i=0;i<28;i++) {
      const mid=(low+high)/2;
      if (fireCutoff(integrateFire(job,mid,method),method)) high=mid;
      else low=mid;
    }
    job.rescueAt=Math.min(job.fireDeadline,moment(now,high+.000001));
  } else job.rescueAt=job.fireDeadline;
  const rate=fireRates(job,method).dose;
  job.cookUntil=Math.min(job.rescueAt,rate>0?moment(now,Math.max(.01,(method.ideal-job.dose)/rate)):job.rescueAt);
}

export function intervene(job,recipe,now,action,focused=false) {
  const method=METHODS[recipe.method];
  if (job.stage!=='cook') return null;
  if (action.move==='heat') {
    if (!Number.isInteger(action.heat)||action.heat<0||action.heat>3) return null;
    job.heat=action.heat;
  } else if (action.move==='pour') {
    if (!method.water||job.poured) return null;
    job.poured=true;
    job.scorch=Math.max(0,job.scorch-25);
    job.dose=round(Math.max(0,job.dose-.6),8);
    job.heat=1;
  } else if (action.move==='toss') {
    if (!method.wokFire||now-(job.lastToss??-Infinity)<.33||(job.tosses??0)>=3) return null;
    const good=job.heat===3&&job.dose>=method.ideal*(focused?.33:.48)&&job.dose<=method.max+(focused?.4:0)&&job.scorch<18;
    job.tosses=(job.tosses??0)+1;
    job.lastToss=now;
    job.toss={timing:good?'clean':job.dose>method.ideal?'late':'early',boost:Math.min(30,(job.toss?.boost??0)+(good?(focused?10:7):0))};
    job.scorch=round(Math.max(0,job.scorch+(good?-3:4)),8);
    if (good) job.sparked=true;
    job.manual=true;
    armFire(job,method,now);
    return good?'翻锅得势 · 镬气 +'+(focused?10:7):'颠勺失拍 · 焦痕加深';
  } else return null;
  job.manual=true;
  armFire(job,method,now);
  return action.move==='pour'?'加汤散气 · 已转文火':'火门已调';
}

export function finishFire(job,recipe,now,focused=false,forced=false) {
  const method=METHODS[recipe.method];
  const margin=focused?method.ideal*.095:0;
  const fault=fireFault(job,method,margin);
  const accurate=Math.abs(job.dose-method.ideal)<=method.ideal*(focused?.17:.055)&&job.scorch<=3;
  let fire=accurate?100:fireScore(job.dose,Math.max(0,job.scorch-(focused?5:0)),method);
  if (forced) fire=Math.min(fire,58);
  if (fault==='焦苦') fire=Math.min(fire,70);
  if (fault==='生腥') fire=Math.min(fire,43);
  Object.assign(job,{stage:'plate',manual:true,heldAt:now,fire:clamp(fire),fireFault:fault});
  if (focused&&!fault) job.toss={timing:'clean',boost:Math.min(40,(job.toss?.boost??0)+7)};
}
