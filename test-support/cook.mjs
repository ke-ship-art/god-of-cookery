import { METHODS } from '../src/data.mjs';
import { chopCue } from '../src/craft.mjs';
import { transition } from '../src/game.mjs';
import { boilDose, fireRates } from '../src/model.mjs';

export const step=(state,type,fields={})=>transition(state,{type,...fields}).state;

export function trialResult(state,fields) {
  let started=step(state,'research',fields);
  if (!started.trial) return {state:started};
  const method=METHODS[started.trial.recipe.method];
  if(method.water) {
    started=step(started,'tick',{dt:boilDose(method)/1.45});
    started=step(started,'trial-step',{move:'heat',heat:1});
  } else if(method.wokFire) started=step(started,'trial-step',{move:'heat',heat:3});
  const job=started.trial.job;
  started=step(started,'tick',{dt:(method.ideal-job.dose)/fireRates(job,method).dose});
  return transition(started,{type:'trial-step',move:'pull'});
}

export function knifeDelay(job,recipe,now) {
  for (let dt=.01;dt<2;dt+=.01) {
    const at=now+dt;
    const cue=chopCue(job,recipe,at);
    if (at-(job.lastCut??-1)>=.22&&Math.abs(cue.point-cue.target)<.025) return dt;
  }
  throw Error('No reachable mark for this cut');
}

export function playDuel(state,{method,sequence='edge',season='ginger',miss=false}={}) {
  let game=step(state,'duel-start',{method:method??state.duel.brief.methods[0],sequence,season});
  assertActive(game);
  while(game.duel.player.job.stage==='prep') {
    const {player,elapsed}=game.duel;
    game=step(game,'tick',{dt:knifeDelay(player.job,player.recipe,elapsed)});
    game=step(game,'duel-step',{move:'chop'});
  }
  const technique=METHODS[game.duel.player.recipe.method];
  if(!miss) {
    if(technique.water) {
      game=step(game,'tick',{dt:boilDose(technique)/1.45});
      game=step(game,'duel-step',{move:'heat',heat:1});
    } else if(technique.wokFire) {
      game=step(game,'duel-step',{move:'heat',heat:3});
      game=step(game,'tick',{dt:technique.ideal*.57});
      for(let i=0;i<3;i++) {
        if(i) game=step(game,'tick',{dt:.4});
        game=step(game,'duel-step',{move:'toss'});
      }
    }
    const job=game.duel.player.job;
    game=step(game,'tick',{dt:(technique.ideal-job.dose)/fireRates(job,technique).dose});
  }
  game=step(game,'duel-step',{move:'pull'});
  return step(game,'tick',{dt:42});
}

function assertActive(game) {
  if(!game.duel?.player) throw Error('Duel setup must start before cooking');
}
