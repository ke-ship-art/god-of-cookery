import { FLAVORS, GOODS, GUESTS, REGIONS, SEASONINGS } from './data.mjs';
import { flavor, quality, seasonFor, withdraw } from './model.mjs';

export const LAB_PRESETS={
  wok:{label:'猛火川香',region:'川菜',main:'chicken',side:'greens',season:'chili',method:'爆',course:1,salt:5,sweet:4,acid:5,oil:7},
  steam:{label:'清鲜粤蒸',region:'粤菜',main:'fish',side:'greens',season:'ginger',method:'蒸',course:2,salt:3,sweet:3,acid:1,oil:2},
  glaze:{label:'酸甜酥熘',region:'鲁菜',main:'fish',side:'tofu',season:'vinegar',method:'熘',course:1,salt:4,sweet:8,acid:7,oil:4},
  simmer:{label:'山珍慢煨',region:'淮扬菜',main:'pork',side:'mushroom',season:'broth',method:'煨',course:2,salt:2,sweet:4,acid:2,oil:2},
};
export function applyLabPreset(draft,key) {
  if (!Object.hasOwn(LAB_PRESETS,key)) return draft;
  const {label,...recipe}=LAB_PRESETS[key];
  return {...draft,...recipe};
}

const seasoningNames={salt:'盐',sweet:'糖',acid:'醋',oil:'油'};
function adjustments(draft,axis,direction,day) {
  const candidates=[];
  const change=(field,value,text)=>{
    if (value!==draft[field]) candidates.push({patch:{[field]:value},text});
  };
  const slider=['salt','sweet','acid','oil',null,'oil','oil'][axis];
  if (slider) {
    const level=Number(draft[slider]);
    const next=Math.min(10,Math.max(0,level+direction*2));
    if (next!==level) change(slider,next,seasoningNames[slider]+(direction>0?'加':'减')+Math.abs(next-level)+' 格');
  }
  for (const [key,item] of Object.entries(SEASONINGS)) change('season',key,'核心调料换成'+item.name);
  if ([4,5].includes(axis)) {
    const seasonal=Object.keys(GOODS).find(key=>GOODS[key].term===seasonFor(day).key);
    for (const key of ['fish','mushroom','greens','tofu',seasonal]) change('main',key,'主料换成'+GOODS[key].name);
  }
  if ([5,6].includes(axis)) {
    for (const method of ['爆','炒','烤','蒸','煨']) change('method',method,'技法改用「'+method+'」');
  }
  return candidates;
}

export function diagnoseLab(draft,guestKey,day,freshness=95) {
  const guest=GUESTS[guestKey],region=REGIONS[draft.region];
  const factors={day,freshness,cut:95,fire:98,plate:96};
  const profile=flavor(draft,{day});
  const sample=quality(draft,factors,guestKey);
  const weightTotal=guest.weights.reduce((sum,n)=>sum+n,0);
  const gaps=profile.map((value,index)=>{
    const patron=(guest.target[index]-value)*guest.weights[index]/weightTotal;
    const style=(region.target[index]-value)/profile.length;
    const customer=Math.abs(patron)>=Math.abs(style);
    return {index,direction:Math.sign(customer?patron:style),weight:Math.abs(patron)+Math.abs(style),
      target:customer?guest.target[index]:region.target[index],audience:customer?guest.name:draft.region};
  }).sort((a,b)=>b.weight-a.weight);
  const gap=gaps[0];
  const axis=gap.index,value=profile[axis],distance=Math.abs(gap.target-value);
  const proposal=adjustments(draft,axis,gap.direction,day).flatMap(candidate=>{
    const changed={...draft,...candidate.patch};
    const revised=flavor(changed,{day})[axis];
    const gain=distance-Math.abs(gap.target-revised);
    if (gain<=0) return [];
    return [{...candidate,gain,score:quality(changed,factors,guestKey).score}];
  }).sort((a,b)=>b.score-a.score||b.gain-a.gain)[0];
  const thresholds=[['绝味',83],['传世珍馐',92]].map(([name,score])=>({name,score,remaining:Math.max(0,score-sample.score)}));
  const advice=distance?
    '最大偏差是「'+FLAVORS[axis]+'」'+(gap.direction>0?'偏低':'偏重')+'。'+value+' / '+gap.target+'（'+gap.audience+'）。'+
      (proposal?(proposal.score<sample.score?'若优先贴合这味，可':'试着')+proposal.text+
        '，预计 '+proposal.score+' 分。':'从主辅料或核心调料各试一种替换。'):
    '七味已贴合目标。可保留配比，用更新鲜的食材试菜。';
  const emphasis=region.target.map((n,i)=>[n,FLAVORS[i]]).sort((a,b)=>b[0]-a[0]).slice(0,2).map(([,name])=>name);
  return {profile,sample,thresholds,advice,proposal,axis:FLAVORS[axis],direction:gap.direction,
    style:draft.region+'偏重'+emphasis.join('、')+'，当前契合 '+sample.regional+'%。'};
}

export function labReport(state,draft,guest) {
  const supply=withdraw(state.stock,draft,state.day,state.elapsed,state.rotation);
  return {...diagnoseLab(draft,guest,state.day,supply?.freshness??95),stocked:!!supply};
}
