import { dishMedallion } from './dining-art.mjs';
import { ENCOUNTERS, encounterRewardText, STREAK_MILESTONES } from './service-events.mjs';

export function serviceChanges(before,after,action) {
  if (action==='fast-forward'||before.phase!=='service'||before.day!==after.day) return null;
  const jobs=new Map(before.jobs.map(job=>[job.id,job]));
  const tables=new Map(before.tables.map(table=>[table.id,table]));
  const settled=after.tables.filter(table=>table.status!=='waiting'&&tables.get(table.id)?.status!==table.status);
  return {
    firing:after.jobs.filter(job=>job.stage==='cook'&&jobs.get(job.id)?.stage!=='cook'),
    served:after.jobs.filter(job=>job.stage==='served'&&jobs.get(job.id)?.stage!=='served'&&job.result),
    mastered:after.jobs.filter(job=>job.master&&!jobs.get(job.id)?.master),
    sparked:after.jobs.filter(job=>job.sparked&&job.stage==='cook'&&
      (job.toss?.boost??0)>(jobs.get(job.id)?.toss?.boost??0)).map(job=>({
        ...job,addedWok:job.toss.boost-(jobs.get(job.id)?.toss?.boost??0),
      })),
    focus:after.focusUntil>before.focusUntil,
    tea:after.tables.some(table=>table.teaAtCourse!==undefined&&tables.get(table.id)?.teaAtCourse===undefined),
    settled,
    encounters:settled.filter(table=>table.encounterMet),
    milestones:STREAK_MILESTONES.filter(mark=>before.streak<mark&&after.streak>=mark),
    takings:after.ledger.sales-before.ledger.sales+after.ledger.tips-before.ledger.tips,
    reputation:Math.round((after.rep-before.rep)*10)/10,
  };
}

export const dishTier = score => score>=92?'heirloom':score>=83?'excellent':score>=69?'fine':'miss';
const gradeSeal={heirloom:'传世珍馐',excellent:'绝味',fine:'佳肴',miss:'火候失手'};
const radiance='<div class="fx-halo"></div><div class="fx-stars">'+Array.from({length:8},(_,i)=>
  '<i style="--spark:'+i+'"></i>').join('')+'</div>';
const dragon='<svg class="fx-dragon" viewBox="0 0 290 180" fill="none"><path class="dragon-trail" d="M263 134C250 163 161 184 98 165 32 145 18 99 42 64 67 27 153 9 217 29 251 40 259 74 230 94 201 114 151 107 141 85 134 71 145 59 167 59"/>'+
  '<path class="dragon-body" d="M242 142c-32 28-104 29-155 6S40 76 83 52s115-31 150 6c18 20 0 37-34 41-21 2-49-2-53-17-3-10 7-17 25-15"/>'+
  '<path class="dragon-scales" d="m61 96 10 5 7-9m1 20 11 3 6-9m6 18 10 2 5-7m3-81 9 7 4-9m14-4 9 8 6-8m14 2 5 8 9-5m-21 62 8-6 10 5m17-4 5-7 11 1"/>'+
  '<path class="dragon-head" d="m167 68 5-9-4-9 11 4 8-9 2 10 9 4 10-3 7 6-2 7-9 3 4 6-12 1-9-6-8 7-14-3 5-6z"/>'+
  '<path class="dragon-whiskers" d="M202 66q12-12 32-10m-27 15q16-1 28 12m-47-32 8-15m-20 18-8-14"/><circle cx="195" cy="62" r="2" fill="#46271b"/></svg>';

export function createStageShow(layer,root) {
  const cap=3;
  const effects=new Map();
  let paused=layer.hasAttribute('data-paused');
  function remove(card) {
    const effect=effects.get(card);
    if (!effect) return;
    clearTimeout(effect.timer);
    card.removeEventListener('animationend',effect.finish);
    effects.delete(card);
    card.remove();
  }
  function arm(card,effect) {
    effect.started=performance.now();
    effect.timer=setTimeout(()=>remove(card),effect.remaining);
  }
  function pause(value) {
    if (value===paused) return;
    paused=value;
    layer.toggleAttribute('data-paused',paused);
    const now=performance.now();
    for (const [card,effect] of effects) {
      if (paused) {
        clearTimeout(effect.timer);
        effect.remaining=Math.max(0,effect.remaining-(now-effect.started));
      } else {
        arm(card,effect);
      }
    }
  }
  function clear() {
    for (const card of effects.keys()) remove(card);
  }
  function center(node,fallback) {
    if (!node) return fallback;
    const box=node.getBoundingClientRect();
    return [box.left+box.width*.5,box.top+box.height*.5];
  }
  const safeX=x=>Math.max(100,Math.min(innerWidth-100,x));
  function point(point) {
    return [safeX(point[0]),Math.max(150,Math.min(innerHeight-80,point[1]))];
  }
  function serveLanding(table,hall) {
    const tabletop=table?.querySelector('.guest-tabletop')?.getBoundingClientRect();
    const card=table?.getBoundingClientRect();
    const scene=table?.querySelector('.guest-scene')?.getBoundingClientRect();
    const area=tabletop??card;
    const x=area?area.left+area.width/2:hall[0];
    const y=Math.min(tabletop?.top??(card?card.bottom-20:hall[1]+64),innerHeight-50);
    return y>=(scene?.bottom??0)+4?[safeX(x),y]:null;
  }
  function add(kind,flair,target,start,markup,text,detail,priority) {
    if (layer.children.length>=cap) {
      const replaceable=[...layer.children].find(item=>Number(item.dataset.priority)<=priority);
      if (!replaceable) return;
      remove(replaceable);
    }
    const card=document.createElement('div');
    card.className='stage-effect '+kind;
    card.dataset.tier=flair;
    card.dataset.priority=priority;
    const [x,y]=kind==='fx-serve'||kind==='fx-settle'?target:point(target);
    const [sx,sy]=point(start??target);
    card.style.setProperty('--fx-x',x+'px');
    card.style.setProperty('--fx-y',y+'px');
    card.style.setProperty('--from-x',(sx-x)+'px');
    card.style.setProperty('--from-y',(kind==='fx-serve'?Math.max(0,sy-y):sy-y)+'px');
    card.innerHTML=markup+'<div class="fx-copy"><strong></strong><small></small></div>';
    const copy=card.querySelector('.fx-copy');
    copy.querySelector('strong').textContent=text;
    copy.querySelector('small').textContent=detail;
    const effect={
      remaining:matchMedia('(prefers-reduced-motion: reduce)').matches?980:1350,
      finish:event=>{if (event.target===card&&!paused) remove(card);},
    };
    effects.set(card,effect);
    card.addEventListener('animationend',effect.finish);
    layer.append(card);
    if (!paused) arm(card,effect);
  }
  function show(changes,state) {
    const stage=root.querySelector('.kitchen-grid');
    const centerStage=center(stage,[innerWidth*.5,innerHeight*.6]);
    const tables=[...root.querySelectorAll('[data-table-id]')];
    const findTable=id=>tables.find(node=>node.dataset.tableId===id);
    const plateFrom=center(root.querySelector('.pass-station'),[innerWidth*.25,centerStage[1]+65]);
    const hall=center(root.querySelector('.orders-panel'),[innerWidth*.72,centerStage[1]+24]);
    if (changes.focus) {
      const anchor=center(root.querySelector('.manager-strip'),centerStage);
      add('fx-master','heirloom',anchor,null,dragon+'<div class="master-ray"></div>','食神入神','七秒 · 稳锅凝神',4);
    }
    for (const job of changes.mastered) {
      const stove=root.querySelector('#stove-'+job.id+' .stove-scene');
      const bench=root.querySelector('.prep-station .prep-theater');
      const anchor=center(stove??bench,centerStage);
      add('fx-master','heirloom',anchor,null,dragon+'<div class="master-ray"></div>','食神亲制',
        state.recipes.find(recipe=>recipe.id===job.recipe).name,4);
    }
    for (const job of changes.sparked) {
      const scene=root.querySelector('#stove-'+job.id+' .stove-scene');
      scene?.classList.add('spark-flash');
      add('fx-spark','heirloom',center(scene,centerStage),null,radiance+'<div class="fx-wok-wave"><i></i><i></i></div>','好一手颠勺！',
        state.recipes.find(recipe=>recipe.id===job.recipe).name+' · 镬气 +'+job.addedWok,3);
    }
    for (const job of changes.served) {
      const recipe=state.recipes.find(item=>item.id===job.recipe);
      const tier=dishTier(job.result.score);
      const table=state.tables.find(item=>item.id===job.table);
      const label=table.banquet?'听雨轩':'第 '+table.number+' 桌';
      const target=serveLanding(findTable(table.id)??tables[0],hall);
      if (!target) continue;
      const score='<span class="fx-score">'+job.result.score+'<small>分</small></span>';
      add('fx-serve',tier,target,plateFrom,radiance+dishMedallion(recipe.image)+score,recipe.name,
        label+' · '+gradeSeal[tier],tier==='heirloom'?3:1);
    }
    if (changes.settled.length) {
      const card=(findTable(changes.settled[0].id)??tables[0])?.getBoundingClientRect();
      const target=[safeX(card?card.left+card.width/2:hall[0]),Math.max(69,card?card.top-4:hall[1]-45)];
      const money=changes.takings>0?'＋¥'+changes.takings.toLocaleString('zh-CN'):'食客离席';
      const rep=changes.reputation;
      const streakTips=changes.settled.reduce((sum,table)=>sum+(table.streakTip??0),0);
      const detail=(rep?'酒楼声望 '+(rep>0?'+':'')+rep:changes.takings>0?'本席已结账':'候菜耗尽')+
        (streakTips?' · 旺火赏 ¥'+streakTips:'');
      add('fx-settle',changes.takings>0?'fine':'miss',target,null,'',money,detail,2);
    }
    for (const table of changes.encounters) {
      const target=center(findTable(table.id),hall);
      add('fx-encounter','excellent',target,null,radiance,'奇遇达成 · '+ENCOUNTERS[table.encounter].name,encounterRewardText(table),3);
    }
    for (const mark of changes.milestones) {
      add('fx-combo','heirloom',[centerStage[0],centerStage[1]-63],null,radiance,
        '灶火连旺 ×'+mark,'好菜接连上桌，赏钱更旺！',3);
    }
  }
  function purchase(key,amount) {
    const stall=[...root.querySelectorAll('[data-market-good]')].find(card=>card.dataset.marketGood===key);
    if (!stall) return;
    const art=stall.querySelector('.stall-display');
    stall.classList.add('stall-stocked');
    add('fx-purchase','excellent',center(art,center(stall,[innerWidth*.5,innerHeight*.5])),null,radiance,
      '鲜货入库',stall.querySelector('h3').textContent+' · −¥'+amount.toLocaleString('zh-CN'),2);
  }
  return {show,pause,clear,purchase};
}
