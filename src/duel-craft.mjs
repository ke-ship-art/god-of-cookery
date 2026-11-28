import { METHODS } from './data.mjs';
import { beginManual, finishFire, intervene, moment } from './craft.mjs';
import { boilDose, clamp, gradeFor, integrateFire, quality, roll } from './model.mjs';

export const DUEL_SECONDS=42;

export function competitionRecipe(brief,method,sequence,season='ginger',rival=false) {
  return {id:rival?'rival-plate':'home-plate',name:(rival?'丰泰楼':'本楼')+' · '+brief.title,main:brief.main,side:'greens',
    region:METHODS[method].water?'粤菜':'川菜',method,sequence,season,course:2,salt:4,sweet:4,acid:4,oil:4,
    image:brief.main==='lamb'?'lion':'grouper',price:88,enabled:false};
}

export function judgeCraft(recipe,job,day,guest,plate=96) {
  const sample=quality(recipe,{day,freshness:job.fresh,cut:job.cut,fire:job.fire,plate,wokBonus:job.toss?.boost??0},guest);
  if (job.fireFault==='生腥'||job.fire<=58&&job.fireFault==='焦苦') sample.score=Math.min(56,sample.score);
  return {...sample,grade:gradeFor(sample.score),fire:job.fire,fault:job.fireFault??''};
}

export function judgeContest(recipe,job,day) {
  const sample=judgeCraft(recipe,job,day,'gourmet');
  if (!sample.fault&&job.cut===100) {
    sample.score=clamp(sample.score+2+(job.fire===100?1:0));
    sample.grade=gradeFor(sample.score);
  }
  return sample;
}

export function rivalContest(brief,state) {
  const seed=state.seed,day=state.day;
  const draw=kind=>roll(seed,`${day}:showdown:${kind}`);
  const technique=brief.methods[Math.floor(draw('method')*brief.methods.length)];
  const method=METHODS[technique];
  const recipe=competitionRecipe(brief,technique,method.water?'glaze':'bloom',method.water?'broth':'chili',true);
  const start=moment(4,draw('knife')*1.8);
  const change=moment(start,method.water?boilDose(method)/1.45+draw('steam')*1.05:method.ideal*.58);
  const pull=moment(change,method.water?method.ideal-boilDose(method)+draw('pull')*.9:method.ideal*(.37+draw('pull')*.14));
  return {recipe,job:{stage:'prep',at:0,cut:83+Math.floor(draw('accuracy')*11),fresh:96},start,change,pull};
}

export function advanceContest(duel,delta,day) {
  const end=Math.min(DUEL_SECONDS,moment(duel.elapsed,delta));
  const rival=duel.rival,opponent=rival.job,home=duel.player.job;
  while (duel.elapsed<end) {
    const at=duel.elapsed;
    const events=[end,opponent.stage==='prep'?rival.start:opponent.stage==='cook'?rival.pull:Infinity,
      opponent.stage==='cook'&&at<rival.change?rival.change:Infinity,home.stage==='cook'?home.rescueAt:Infinity];
    const next=Math.min(...events.filter(time=>time>at));
    for (const side of [duel.player,rival]) {
      if (side.job.stage==='cook') Object.assign(side.job,integrateFire(side.job,next-at,METHODS[side.recipe.method]));
    }
    duel.elapsed=next;
    if (opponent.stage==='prep'&&next>=rival.start) {
      beginManual(opponent,rival.recipe,next);
      opponent.heat=3;
    }
    if (opponent.stage==='cook'&&next===rival.change) {
      intervene(opponent,rival.recipe,next,METHODS[rival.recipe.method].water?{move:'heat',heat:1}:{move:'toss'});
    }
    if (opponent.stage==='cook'&&next>=rival.pull) {
      finishFire(opponent,rival.recipe,next);
      rival.result=judgeContest(rival.recipe,opponent,day);
    }
    if (home.stage==='cook'&&next>=home.rescueAt) {
      finishFire(home,duel.player.recipe,next,false,true);
      duel.player.result=judgeContest(duel.player.recipe,home,day);
    }
    if (duel.player.result&&rival.result) break;
  }
  if (duel.elapsed>=DUEL_SECONDS&&!duel.player.result) {
    duel.player.result={score:0,grade:'凡品',profile:Array(7).fill(0),fire:0,fault:'超时'};
  }
}
