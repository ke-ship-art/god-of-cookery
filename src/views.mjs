import { BANQUETS, BANQUET_COURSES, COURSES, DUEL, EXPANSION, FLAVORS, GOODS, GUESTS, METHODS, PACES, REGIONS, SEASONINGS, STAFF, STAFF_ROLES } from './data.mjs';
import { banquetBlockers, banquetCandidates, banquetIngredients, banquetRequirements, banquetStock, banquetTip, banquetUnlocked,
  checkBanquet, coronationProgress, coronationUnlocked, defenseCost, defenseDiscount, signatureGrade, tastingWindow } from './banquets.mjs';
import { canExpand, costOf, houseName, masterTarget, netCash, nextArrival, offer, orderTable, recipeFor, rivalClosed, rivalToday, SERVICE_END, signatureRecipes, SPEEDS, stoveCount, tableName, TEA_SECONDS } from './game.mjs';
import { available, clamp, fireDoseLimit, freshness, gradeFor, needs, passSeconds, plateHeat, quality, seasonalRecipe, seasonFor, signaturePremium, stoveStatus, TERM_LENGTH } from './model.mjs';
import { servicePause } from './workspace.mjs';
import { ENCOUNTERS, encounterRewardText, sparkWindow, STREAK_MILESTONES } from './service-events.mjs';
import { dishKeys, dishMedallion, guestMood, guestPortrait, methodGroup, tableQuote } from './dining-art.mjs';
import { LAB_PRESETS, labReport } from './lab-guide.mjs';
import { hallFurnishing, houseBanner, houseBrand, houseCorners, houseRailArt } from './house-art.mjs';
import { hearthArt, stallScenery, wokScenery } from './scenery.mjs';

export const money = value => '¥'+Math.round(value).toLocaleString('zh-CN');
export const esc = value => String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export const icon = value => '<span class="ico" aria-hidden="true">'+value+'</span>';
const disabled = value => value?' disabled':'';
const choice = (val, text, selected, off=false) => '<option value="'+esc(val)+'"'+(val===selected?' selected':'')+disabled(off)+'>'+esc(text)+'</option>';
const button = (text, action, key='', cls='', off=false, attrs='') => '<button type="button" class="btn '+cls+'" data-action="'+action+'" data-key="'+esc(key)+'"'+disabled(off)+' '+attrs+'>'+text+'</button>';
const navs = [
  ['market','早市','▧','05:00'],['kitchen','后厨','♨','10:00'],['menu','菜牌','▤',''],['lab','研味室','◈',''],['staff','班底','♙',''],['ledger','账房','▥',''],
];
const time = state => {
  if (state.phase==='morning') return '05:00';
  if (state.phase==='night') return '22:00';
  const m=600+Math.floor(Math.min(SERVICE_END,state.elapsed)*720/SERVICE_END);
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
};
export const formatTime = time;
const stat = (ico,label,value,id='') => '<div class="stat"><span class="stat-mark" aria-hidden="true">'+ico+'</span><div><small>'+label+'</small><strong '+(id?'id="'+id+'"':'')+'>'+value+'</strong></div></div>';
export function top(state, ui) {
  return '<div class="brand"><span class="seal" aria-hidden="true">食</span><div><div class="brand-title">中华食神</div><div class="brand-sub">舌尖商业帝国</div></div>'+houseBrand(state)+'</div>'+houseCorners(state)+'<div class="top-stats">'+
    stat('◴','酒楼历','第 '+state.day+' 日')+stat('◷','时辰',time(state),'clock')+stat('◉','账房银钱',money(state.cash))+stat('✦','酒楼声望',state.rep+' / 100')+
    '</div><div class="top-tools">'+button('食单','codex','','ghost')+button('手记','desk-dialog','','ghost')+
    button(ui.sound?'♫ 已开声':'♪ 音效','sound','','ghost',false,'aria-pressed="'+ui.sound+'"')+
    '<button class="iconbtn" type="button" data-action="help" aria-label="掌柜指南" title="掌柜指南">?</button></div>';
}
export function rail(state, ui) {
  const stage = { morning:'晨间备货',service:'营业中',night:'已收市' }[state.phase];
  return '<h2 class="rail-title">'+houseName(state)+houseRailArt(state)+'</h2><nav class="nav">'+navs.map(([key,label,mark,hint])=>
    '<button type="button" data-action="nav" data-key="'+key+'" '+(key===ui.view?'class="active" aria-current="page"':'')+'>'+icon(mark)+label+
    (hint?'<span class="nav-hint">'+hint+'</span>':'')+'</button>').join('')+
    '</nav><div class="rail-bottom"><span>'+stage+'</span><span id="save-state">'+(ui.storageBlocked?'存档暂不可写':'自动存档')+'</span></div>';
}
function hero(art,label,title,description,action='',compact=false) {
  return '<section class="hero '+art+(compact?' compact':'')+'"><div><div class="hero-meta"><i class="dot"></i>'+label+'</div><h1>'+title+'</h1><p>'+description+'</p>'+action+'</div></section>';
}
function sec(title,desc='',action='') {
  return '<div class="section-head"><div><h2>'+title+'</h2>'+(desc?'<p>'+desc+'</p>':'')+'</div>'+action+'</div>';
}
function head(title,desc='',action='') {
  return '<div class="page-head"><div><h1>'+title+'</h1>'+(desc?'<p>'+desc+'</p>':'')+'</div>'+action+'</div>';
}
const tag = (text,cls='') => '<span class="tag '+cls+'">'+text+'</span>';
function tabs(group, options, value, label, extra='') {
  return '<div class="work-tabs '+extra+'" role="group" aria-label="'+label+'">'+options.map(([key,name])=>
    button(name,'panel',group,value===key?'active':'ghost',false,'data-panel="'+key+'" aria-pressed="'+(value===key)+'"')).join('')+'</div>';
}
function page(items,ui,key,size) {
  const count=Math.max(1,Math.ceil(items.length/size));
  const index=Math.min(count-1,Math.max(0,ui.pages[key]??0));
  const controls=count>1?'<div class="pager" aria-label="分页">'+button('上页','page',key,'ghost',index===0,'data-direction="back" data-index="'+(index-1)+'"')+
    '<span class="mono" aria-live="polite">'+(index+1)+' / '+count+'</span>'+button('下页','page',key,'ghost',index+1===count,'data-direction="forward" data-index="'+(index+1)+'"')+'</div>':'';
  return {items:items.slice(index*size,(index+1)*size),controls};
}
const banquetStatus={reserved:'已接帖 · 备料留库',seated:'连环出菜中',paid:'已结席',failed:'已散席'};
const duelOffered = state => state.phase==='morning'&&!state.duel&&rivalToday(state)?.type==='duel';
const duelLink = state => duelOffered(state)?button('斗菜战帖','ledger-duel','','ghost'):'';
const termLabel = day => {
  const term=seasonFor(day);
  return '时值'+term.name+' · '+term.hint;
};
const info = (title,value) => '<dt>'+title+'</dt><dd>'+value+'</dd>';
const ingredients = ['fish','mushroom','chicken','greens'];
function art(type,key,label) {
  const index=(type==='ing'?ingredients:dishKeys).indexOf(key);
  return '<div class="art '+type+' pos'+Math.max(0,index)+'">'+tag(label)+'</div>';
}
function signatureBoard(state,ui) {
  const signatures=page(signatureRecipes(state),ui,'signatures',ui.short?3:5);
  return '<section class="desk-card signature-board"><h3>大堂 · 招牌菜榜</h3>'+
    (signatures.items.length?'<ul>'+signatures.items.map(recipe=>'<li>'+button('<span>'+esc(recipe.name)+'</span><small>'+
      (recipe.enabled?gradeFor(recipe.signature.score)+' · 席金 '+money(signaturePremium(recipe.signature.score)):'待挂牌')+'</small>',
      'showcase',recipe.id,'signature-link')+'</li>').join('')+'</ul>'
      :'<p>研味评为绝味或传世珍馐，即可入榜。挂牌后可接慕名而来的包桌。</p>')+signatures.controls+'</section>';
}
function duelRevealed(state,duel) {
  const victory=duel.status==='won';
  const paid=new Set(state.tables.filter(table=>table.status==='paid').map(table=>table.id));
  const best=state.jobs.filter(job=>job.stage==='served'&&Number.isFinite(job.result?.score)&&paid.has(job.table))
    .sort((a,b)=>b.result.score-a.result.score)[0];
  const dish=best&&recipeFor(state,best);
  const home=dish?dishMedallion(dish.image):'<div class="duel-porcelain"><span>本楼<br>名馔</span></div>';
  const opponent='<div class="duel-porcelain rival-porcelain"><span>丰泰<br>暗标</span>'+
    (victory?'<svg viewBox="0 0 80 80" aria-hidden="true"><path d="m58 7-8 20 4 14-17 8-6 21m18-43-15 5-9-9m13 27 17 7 9 11" fill="none" stroke="#e6a875" stroke-width="1.3"/></svg>':'')+'</div>';
  const panel=(art,title,score,caption,side)=>'<div class="duel-stand '+side+'">'+art+'<strong>'+title+
    '</strong><b>'+score+' <small>分</small></b><span>'+caption+'</span></div>';
  return '<section class="well duel-card duel-revealed" data-result="'+duel.status+'"><h3>丰泰楼 · 暗标打擂台</h3>'+
    '<div class="duel-stage">'+panel(home,dish?esc(dish.name):'本楼名馔',duel.player,dish?gradeFor(best.result.score):'本楼最高分','duel-home')+
    '<div class="duel-verdict"><span>擂</span><strong>'+(victory?'胜':'惜败')+'</strong></div>'+
    panel(opponent,'丰泰楼暗盘',duel.rival,victory?'<span class="duel-closure">闭门整顿二日</span>':'暗标揭晓','duel-rival')+
    '</div>'+(victory?'<dl class="duel-rewards">'+info('彩头已入账','＋'+money(DUEL.prize))+
      info('声望','＋'+DUEL.reputation)+info('两晨同行底价','−'+DUEL.bidDiscount*100+'%')+'</dl>':
      '<p class="duel-loss">押注 '+money(DUEL.stake)+' 已结 · 同行底价照常</p>')+'</section>';
}
function duelView(state) {
  const duel=state.duel;
  if (duel?.status==='won'||duel?.status==='lost') return duelRevealed(state,duel);
  let body='<p>'+DUEL.text+' 胜得 '+money(DUEL.prize)+' 彩头、'+DUEL.reputation+' 点声望，丰泰楼歇业 '+DUEL.closedDays+' 日。</p>';
  if (rivalClosed(state)) {
    body='<p>丰泰楼闭门整顿，本轮尚余 '+(state.rivalQuietUntil-state.day+1)+' 日。同行竞价底价下调 '+DUEL.bidDiscount*100+'%，早市配额与班底照常经营。</p>';
  } else if (duel?.status==='accepted') {
    body+='<p>已押 '+money(DUEL.stake)+'，收市开榜。</p>';
  } else if (duel?.status==='declined') {
    body='<p>本日已辞帖，酒楼声望减 '+DUEL.declinedPenalty+' 点。</p>';
  } else if (duelOffered(state)) {
    body+='<div class="buttons">'+button('接战 · '+money(DUEL.stake),'duel-accept','','primary',state.cash<DUEL.stake)+
      button('婉拒 · −'+DUEL.declinedPenalty+' 声望','duel-decline','','ghost')+'</div>';
  } else {
    body='<p>今日暂无斗菜战帖。</p>';
  }
  return '<section class="well duel-card"><h3>'+DUEL.title+'</h3>'+body+'</section>';
}
export function desk(state,ui,inDialog=false) {
  const rival=rivalToday(state);
  const ledger=state.ledger;
  const business = state.phase==='morning' ?
    '<div class="desk-card day-controls"><h3>今日席位</h3>'+
    '<div class="stack">'+Object.entries(PACES).map(([key,p])=>button(p.label+' · '+(p.waves.length+1)+' 桌','pace',key,state.pace===key?'active':'ghost',false,'title="'+p.note+'" aria-pressed="'+(state.pace===key)+'"')).join('')+'</div>'+
    button('开堂迎客','open','','primary')+'</div>' : state.phase==='service' ?
    '<div class="desk-card"><h3>大堂席位</h3><p>今日入座 '+state.tables.length+' 桌，已结账 '+ledger.tables+' 桌，退席 '+ledger.walkouts+' 桌。</p>'+
    button(state.closing?'满座牌已挂':'挂满座牌','close','', 'ghost',state.closing)+'</div>' :
    '<div class="desk-card"><h3>店门已合</h3><p>伙计领薪、铺租结清。明日晨点会报废到期食材。</p>'+button('翻至次日','next','','primary')+'</div>';
  const rivalPanel = rival?.type==='duel'||rivalClosed(state)?duelView(state):rival ? '<div class="desk-card"><h3>'+rival.title+'</h3><p>'+rival.text+'</p>'+
    (state.rivalChoice?tag('已议定对策','good'):state.phase==='morning'?
      '<div class="stack">'+rival.actions.map(([key,name,base,detail])=>{
        const cost=defenseCost(base,state.standing);
        const discount=defenseDiscount(state.standing);
        return '<div class="rival-option">'+button(name+' · '+money(cost),'defend',key,'ghost',state.cash<cost)+
          '<small>'+detail+(discount?' 官绅减免 '+discount+'%，原价 '+money(base)+'。':'')+'</small></div>';
      }).join('')+'</div>':'')+'</div>' : '';
  const room=state.expanded?'<section class="desk-card private-summary"><h3><span class="private-mark">雅</span>听雨轩</h3>'+
    '<p>'+(state.banquet?BANQUETS[state.banquet.type].name+' · '+banquetStatus[state.banquet.status]:'今日尚无宴帖。清晨可在账房选席。')+'</p>'+
    button('查看宴帖','ledger-room','','quiet')+'</section>':'';
  const current=ui.panels.desk??'day';
  const content={
    day:business+duelLink(state)+
      '<div class="desk-card ledger-mini"><h3>今日流水</h3><dl>'+
      info('开堂收入',money(ledger.sales+ledger.tips))+info('早市采买',money(ledger.purchases))+
      info('账面净流','<span class="net">'+money(netCash(ledger))+'</span>')+'</dl></div>',
    rivals:rivalPanel||'<div class="desk-card"><p>今日商情平静。</p></div>',
    signatures:signatureBoard(state,ui),
    news:'<div class="desk-card"><h3>店中见闻</h3><ul class="desk-activity">'+state.notes.slice(0,ui.short?3:5).map(note=>
      '<li class="'+note.kind+'">'+esc(note.text)+'</li>').join('')+'</ul>'+button('查看全部见闻','ledger-news','','quiet')+'</div>',
    room,
  };
  const options=[['day','今日'],['rivals','商情'],['signatures','招牌'],['news','见闻']];
  if (state.expanded) options.push(['room','雅间']);
  const selected=Object.hasOwn(content,current)&&content[current]?current:'day';
  const title=inDialog?'<div class="dialog-top"><h2 id="dialog-title">掌柜手记</h2>'+button('关上','dismiss','','ghost')+'</div>':
    '<div class="desk-top"><h2>掌柜手记</h2><span>第 '+state.day+' 日</span></div>';
  return title+'<div class="term-strip">'+termLabel(state.day)+'</div>'+tabs('desk',options,selected,'手记分类')+
    '<div class="desk-content">'+content[selected]+'</div>';
}
function marketCard(state,key) {
  const good=GOODS[key], lot=offer(state,key);
  const status={open:'待竞价',won:'已拍下',lost:'已流失'}[lot.status];
  const seasonal=good.term&&good.term===seasonFor(state.day).key;
  const figure='<div class="stall-display"'+(good.term?' data-term="'+good.term+'"':'')+'>'+stallScenery(key,good)+
    '<span class="stall-sign">'+good.vendor+'</span>'+(good.term?tag(seasonal?'当季':'过季 · 三倍单价',seasonal?'good':'warn'):'')+'</div>';
  return '<article class="card market-card" data-market-good="'+key+'" data-lot="'+lot.status+'">'+figure+'<div class="card-body">'+
    '<div class="card-name"><h3>'+good.name+'</h3>'+tag(status,lot.status==='won'?'good':lot.status==='lost'?'warn':'ink')+'</div>'+
    '<small class="stall-freshness" data-fresh="'+(lot.fresh>=95?'bright':lot.fresh>=88?'good':'fading')+'" style="--stall-fresh:'+lot.fresh+'%">'+
      '<span>'+lot.qty+' 份</span><span>鲜度 '+lot.fresh+'%</span></small>'+
    '<div class="market-lot"><div class="lot-prices"><span>'+(lot.status==='open'?'整批起拍':'掌柜出价')+'</span>'+
    (state.scouted?'<small class="tooltip">同行底价 '+money(lot.benchmark)+'</small>':'')+'</div>'+
    '<strong>'+money(lot.status==='open'?lot.opening:lot.bid)+'</strong></div>'+
    '<div class="buttons">'+button('递价','bid-dialog',key,'primary',state.phase!=='morning'||lot.status!=='open')+
    button('零买','retail-dialog',key,'ghost',state.phase!=='morning'||lot.retailRemaining===0)+'</div></div></article>';
}
function stockView(state,ui) {
  const held=state.banquet?.status==='reserved'?banquetStock(state,false):null;
  const free=held?banquetStock(state):null;
  const stock=page(Object.entries(GOODS),ui,'stock',ui.low?4:ui.small?6:10);
  return sec('冷库库存',state.rotation==='fresh'?'先用鲜货，陈货可能留到报废。':'先用鲜度较低的批次，过期自动报废。',button(state.rotation==='fresh'?'切回先入先出':'改为先用鲜货','rotation',state.rotation==='fresh'?'fifo':'fresh','ghost',state.phase!=='morning'))+'<div class="stock-grid">'+stock.items.map(([key,good])=>{
    const qty=available(state.stock,key,state.day,state.elapsed);
    const fresh=state.stock.filter(lot=>lot.good===key).map(lot=>freshness(lot,state.day,state.elapsed)).filter(Boolean);
    const range=qty?'鲜度 '+Math.min(...fresh)+(Math.min(...fresh)!==Math.max(...fresh)?'–'+Math.max(...fresh):'')+'%':'暂无余量';
    const season=good.term?' · '+(good.term===seasonFor(state.day).key?'当季':'过季'):'';
    const reserved=held&&held[key]-free[key]>0?'<small class="reserved-note">雅间留 '+(held[key]-free[key])+' 份</small>':'';
    return '<div class="stock"><span class="chop">'+good.name[0]+'</span><div><strong>'+good.name+'</strong><small>'+range+season+'</small>'+reserved+'</div><span class="mono">'+qty+' 份</span></div>';
  }).join('')+'</div>'+stock.controls;
}
function marketView(state,ui) {
  const seasonalKeys=Object.keys(GOODS).filter(key=>GOODS[key].term);
  const active=seasonalKeys.find(key=>GOODS[key].term===seasonFor(state.day).key);
  const selection=ui.panels.market??'stalls';
  const groups={
    stalls:['头档竞价','报价高于同行，才拿得下整批鲜货。',ingredients.slice(0,3)],
    harvest:['河埠旬味','节气第 '+seasonFor(state.day).dayInTerm+' / '+TERM_LENGTH+' 日 · 当季鲜、香各增 20%。',[active,...seasonalKeys.filter(key=>key!==active)]],
    staples:['常备货摊','菜蔬、肉案和豆坊每日开市。',['greens','pork','tofu']],
  };
  let body;
  if (selection==='stock') body=stockView(state,ui);
  else {
    const [name,desc,keys]=groups[selection];
    const compact=ui.small&&(ui.short||state.phase==='service');
    const compactSize=ui.tiny&&!ui.wideShort?1:2;
    const lots=page(keys,ui,'market-'+selection,compact?compactSize:4);
    body=sec(name,desc,button(state.scouted?'盘口已打听':'打听盘口 · ¥18','scout','','ghost',state.phase!=='morning'||state.scouted||state.cash<18))+
      '<div class="market-lots">'+lots.items.map(key=>marketCard(state,key)).join('')+'</div>'+lots.controls;
  }
  const morning=state.phase==='morning';
  const live=state.phase==='service';
  const label=morning?'05:00　·　'+termLabel(state.day):time(state)+' · '+(live?'营业进行中':'今日已收市');
  const action=morning?button('备妥开堂','open','','primary')+duelLink(state):
    live?button('回大堂看营业','return-kitchen','','primary'):'';
  return '<div class="market-work">'+hero('market',label,morning?'五更赴市':'早市已闭市',
    morning?'舟船卸货，鱼栏开价。天光未亮，酒楼一天的盈亏已在这一杆秤上。':'档口已收摊。清晨 05:00 可再采买。',
    action?'<div class="buttons market-start">'+action+'</div>':'')+
    '<section class="market-panel">'+tabs('market',[['stalls','头档'],['harvest','旬味'],['staples','常备'],['stock','冷库']],selection,'早市分区')+body+'</section></div>';
}
function menuView(state,ui) {
  const live=state.phase==='service';
  const filter=ui.panels.menu??'all';
  const recipes=state.recipes.filter(recipe=>filter==='all'||(filter==='enabled'&&recipe.enabled)||(filter==='signature'&&recipe.signature));
  const shown=page(recipes,ui,'menu-'+filter,ui.small?(ui.short?1:2):3);
  return head('酒楼菜牌',state.recipes.filter(r=>r.enabled).length+' 道已挂牌 · 冷盘、热炒、大菜依次出桌。',button('去研味室','nav','lab',live?'ghost':'primary'))+
    tabs('menu',[['all','全部'],['enabled','已挂牌'],['signature','招牌菜']],filter,'菜牌筛选')+
    '<div class="menu-grid menu-pages">'+(shown.items.map(recipe=>{
      const unlock=REGIONS[recipe.region].unlock, off=state.day<unlock;
      return '<article class="card">'+art('dish',recipe.image,recipe.region+' · '+COURSES[recipe.course])+'<div class="card-body"><div class="card-name"><h3>'+esc(recipe.name)+'</h3>'+
        (off?tag('第 '+unlock+' 日解锁','ink'):tag(recipe.enabled?'挂牌':'暂撤',recipe.enabled?'good':'ink'))+'</div><small>'+
        GOODS[recipe.main].name+' · '+GOODS[recipe.side].name+' · '+recipe.method+' · 今日参考成本 '+money(costOf(recipe,state.day))+
        (seasonalRecipe(recipe,state.day)?' · 当季旬味':'')+'</small>'+
        '<form class="recipe-price" data-form="price" data-key="'+recipe.id+'"><input aria-label="'+esc(recipe.name)+'售价" name="price" type="number" min="8" max="168" required value="'+recipe.price+'"'+disabled(off||live)+'>'+
        '<button class="btn ghost" type="submit"'+disabled(off||live)+'>改价</button>'+
        button(recipe.enabled?'撤下':'挂牌','menu',recipe.id,recipe.enabled?'ghost':'primary',off||live)+'</form>'+
        (recipe.signature?button('工笔名鉴 · '+gradeFor(recipe.signature.score),'showcase',recipe.id,'quiet'):'')+'</div></article>';
    }).join('')||'<p class="well muted">这一栏暂无菜品。</p>')+'</div>'+shown.controls;
}
const jobNames = {raw:'待切',prep:'切配',ready:'待下锅',cook:'炉上',plate:'待传',served:'已上桌',waste:'作废'};
const stationNames = ['一灶','二灶','三灶'];
export const workTables = state => state.tables.toSorted((a,b)=>
  Number(b.status==='waiting')-Number(a.status==='waiting')||Number(!!b.banquet)-Number(!!a.banquet));
export const orderPageSize = ui => ui.wideShort?6:ui.low?3:ui.short?6:9;
export function ticketPageSize(ui) {
  if (ui.tiny) return 2;
  if (ui.low||(ui.small&&ui.short)) return 3;
  return ui.short?4:6;
}
const meter = (id,start=0,span=0,cut=false,tasting=null) => '<div class="meter" id="'+id+'">'+
  (cut?'<i class="needle"></i>':'<b></b>')+(span?'<i class="zone" style="--start:'+start+'%;--span:'+span+'%"></i>':'')+
  (tasting?'<i class="tasting-mark" style="--tasting:'+tasting.marker+'%" title="'+tasting.limit+' 秒御前赏味时限"></i>':'')+'</div>';
function tableCard(state,table,ui) {
  const status=table.status==='paid'?tag('已结账','good'):table.status==='left'?tag('已退席','warn'):'<span class="tag"><span id="wait-'+table.id+'"></span> 秒</span>';
  const labels=(table.visit||table.critic)&&table.status==='waiting'?'生面孔 · ':table.visit?'暗访评委 · ':'';
  const contract=table.banquet?BANQUETS[table.banquet]:null;
  const encounter=ENCOUNTERS[table.encounter];
  const bill=contract?contract.name+' · '+table.served+' / '+contract.slots.length+' 道 ·':
    table.signature?'慕名包桌 · 席金 '+money(table.premium)+' · 合计':labels+GUESTS[table.guest].name+' ·';
  const protection=state.day===1&&state.tables.indexOf(table)<2&&table.status==='waiting'?' · 新手宽候':'';
  const title=contract?'<span class="private-mark">雅</span>'+tableName(table):tableName(table);
  const jobs=state.jobs.filter(job=>job.table===table.id);
  const tickets=page(jobs,ui,'tickets-'+table.id,ticketPageSize(ui));
  const laid=jobs.filter(job=>job.stage==='served').sort((a,b)=>(a.passUntil??0)-(b.passUntil??0));
  const tasting=tastingWindow(table,state.elapsed);
  return '<article data-table-id="'+table.id+'" class="well table '+table.status+(table.signature?' booked-table':'')+(contract?' private-table':'')+'"><div class="rowline"><h3>'+title+(encounter?' <span class="encounter-seal">奇遇</span>':'')+'</h3>'+status+'</div><p class="fine">'+bill+' '+money(table.total)+(contract?'':protection)+'</p>'+
    (encounter?'<p class="encounter-condition"><strong>'+encounter.name+'</strong><span>'+(table.encounterMet?encounterRewardText(table):encounter.condition)+'</span></p>':'')+
    '<div class="guest-scene" id="guest-'+table.id+'" data-mood="'+guestMood(table,state.elapsed)+'">'+hallFurnishing+guestPortrait(table)+
    '<blockquote id="quote-'+table.id+'">'+tableQuote(table,jobs,state.elapsed)+'</blockquote></div>'+
    (contract&&table.satisfaction!==undefined?'<p class="fine">全席满意度 '+table.satisfaction+' 分</p>':'')+
    (table.status==='waiting'?meter('patience-'+table.id,0,0,false,tasting):'')+
    (tasting?'<p class="royal-timing" id="tasting-'+table.id+'"></p>':'')+
    tickets.items.map(job=>'<div class="ticket"><span>'+
      (contract?(job.sequence+1)+' · '+BANQUET_COURSES[contract.slots[job.sequence]]:COURSES[job.course])+' · '+esc(recipeFor(state,job).name)+
      (job.master?' <strong class="master-mark">食神亲制</strong>':job.sparked?' <strong class="master-mark">已点睛</strong>':'')+'</span><em>'+(job.result?job.result.score+' 分':jobNames[job.stage])+'</em></div>').join('')+tickets.controls+
    (laid.length?'<div class="guest-tabletop" aria-label="已上桌菜品">'+laid.map(job=>{
      const recipe=recipeFor(state,job);
      return '<span class="laid-dish" title="'+esc(recipe.name)+'" role="img" aria-label="'+esc(recipe.name)+'">'+dishMedallion(recipe.image)+'</span>';
    }).join('')+'</div>':'')+'</article>';
}
const fireLabels={idle:'灶台空闲',warming:'掌灶中',golden:'最佳火候',warning:'待撤火'};
const particles='<i></i><i></i><i></i><i></i>';
const masterScroll='<svg class="master-scroll" viewBox="0 0 290 128" preserveAspectRatio="none" aria-hidden="true">'+
  '<path d="M6 48Q-1 8 34 8h184q35 0 44 19-3 12-16 11-10-1-11-8 0-6 12-7M284 77q8 43-28 44H69q-36 0-43-15-4-11 12-13 10-1 11 6-1 6-11 6"/>'+
  '<path d="m245 25 5-7-2-5 8 4 5-4 2 6 10 2-1 5-7 4-6-2-4 5-5-5z"/>'+
  '<path d="M269 24q9-5 13-3m-13 7 11 5M15 8l5 5-5 5-5-5zM266 110l5 5-5 5-5-5z"/></svg>';
const stoveware={
  simmer:'<svg class="cook-vessel simmer-vessel" viewBox="0 0 200 74"><ellipse cx="100" cy="60" rx="65" ry="9" fill="#190e0d"/><path d="M51 33h98l-12 23q-5 8-37 9-33-1-38-9z" fill="#a06442" stroke="#dfab72" stroke-width="2"/><path d="M56 39q43 12 87 0M67 54q35 9 66 0" fill="none" stroke="#613525" stroke-width="3"/><path d="M53 37q-17-12-21 0 2 8 25 9m92-9q16-12 20 0-3 8-24 9" fill="none" stroke="#c18252" stroke-width="4"/><path d="M48 33q5-13 44-16h17q36 3 43 16-53 16-104 0z" fill="#bb8156" stroke="#ebbd82" stroke-width="2"/><path d="M93 18v-5q7-5 14 0v5" fill="#784b34" stroke="#d69f64" stroke-width="3"/><g class="simmer-bubbles" fill="#ffe3ae"><circle cx="90" cy="39" r="2"/><circle cx="105" cy="41" r="2.5"/><circle cx="117" cy="39" r="1.7"/></g></svg>',
  steamer:'<svg class="cook-vessel steamer-vessel" viewBox="0 0 200 74"><path d="M48 23h104v38q-51 18-104 0z" fill="#bc8c48" stroke="#f1d49b" stroke-width="2"/><path d="M48 38q51 13 104 0m-104 10q51 13 104 0m-104 10q51 13 104 0" fill="none" stroke="#75512d" stroke-width="3"/><path d="M61 29v33m16-29v33m15-31v34m16-34v34m15-36v33m16-37v33" stroke="#ecc88a" stroke-width="2"/><ellipse cx="100" cy="24" rx="54" ry="13" fill="#d6b471" stroke="#f7db9e" stroke-width="2"/><path d="m62 22 71 9M69 16l67 10m-50-14 49 9m-76 5 29-12m-12 15 38-16m-17 19 37-15" stroke="#a27340" stroke-width="1.4"/><path d="M93 23q6-16 14 0" fill="none" stroke="#725030" stroke-width="4"/></svg>',
  roast:'<svg class="cook-vessel roast-vessel" viewBox="0 0 200 74"><path d="M44 47h112l-9 14q-48 13-94 0z" fill="#38302a" stroke="#a58264" stroke-width="2"/><g class="roast-embers" fill="#d3693c"><path d="m60 54 8-7 13 7-8 7zM86 56l11-10 11 8-7 8zM111 55l10-8 12 7-6 7zM132 53l6-7 9 5-4 8z"/></g><path d="M38 44 60 27h84l18 17z" fill="#312721" stroke="#c49973" stroke-width="3"/><path d="m60 45 16-18m2 18 12-18m8 18 6-18m12 18 3-18m15 18-1-18" stroke="#b3957a" stroke-width="1.8"/><path d="m59 18 83 17m-69-18 77 17" stroke="#e7c092" stroke-width="2"/><path d="m71 16 58 13m-46-12 54 12" stroke="#ad613a" stroke-width="7" stroke-linecap="round" stroke-dasharray="10 5"/></svg>',
};
function stoveScene(group,index,master,control) {
  const wok=group==='wok'||group==='idle';
  return '<div class="stove-scene"><div class="stove-illustration" aria-hidden="true"><div class="stove-halo"></div>'+hearthArt+
    '<div class="stove-flames">'+particles+'<i></i><i></i><i></i></div>'+(wok?wokScenery(index,group==='wok'):stoveware[group])+
    '<div class="stove-vapor">'+particles+'</div><div class="stove-plume">'+particles+'</div><div class="stove-sparks">'+particles+'</div>'+
    (wok?'<div class="scene-garnish">'+particles+'</div>':'')+'</div>'+
    (control?'<div class="spark-target" aria-hidden="true"><i></i><i></i></div>'+control:'')+
    (master?'<span class="master-stove-seal">食神亲制</span>':'')+'</div>';
}
function prepTheater(recipe,helper) {
  return '<div class="prep-theater" aria-hidden="true" data-worker="'+(helper??'house')+'"'+(recipe?' data-prepping':'')+
    (['chicken','fish','pork','lamb'].includes(recipe?.main)?' data-protein':'')+'>'+
    '<svg viewBox="0 0 220 58"><path d="M20 26 45 14h123l32 13-25 23H37z" fill="#876041" stroke="#dda36e" stroke-width="1.6"/><path d="M20 28v7l17 22h138l25-22v-8l-25 23H37z" fill="#593a2a"/><path d="M38 32q48-13 134-7m-133 16q62-11 132-5" fill="none" stroke="#bc8855" stroke-width="1.4"/><g fill="var(--chop-color,#adc17d)"><ellipse cx="110" cy="36" rx="16" ry="4"/><path d="m89 31 8-2 4 6-8 2zM120 32l8-4 7 5-10 4z"/></g><g class="cleaver"><path d="m77 9 49 0-2 19-41 3q-6-1-6-8z" fill="#d9dfd7" stroke="#5b615b" stroke-width="1.3"/><path d="m81 27 39-2" stroke="#f4eee0"/><path d="m126 12 23 3 7 6-6 4-26-6z" fill="#553327" stroke="#b77e50" stroke-width="1.3"/><circle cx="136" cy="17" r="1.3" fill="#e9b980"/></g></svg>'+
    '<div class="prep-flecks">'+particles+'</div><div class="prep-polish"></div></div>';
}

const sparkLabels={wok:'淋明油',simmer:'撇浮提鲜',steamer:'掀盖淋豉',roast:'刷蜜增香'};
const sparkState = (job,recipe,elapsed) => job.sparked||(job.toss?.boost??0)>=8?'done':sparkWindow(job,recipe,elapsed)?'ready':'wait';
const sparkText = (group,status) => status==='done'?'点睛成！':status==='ready'?sparkLabels[group]+' · +8 镬气':'静候点睛';
function stoveCard(state,station,index,job,paused) {
  const recipe=job&&recipeFor(state,job);
  const method=recipe&&METHODS[recipe.method];
  const phase=job?stoveStatus(job,method).phase:'idle';
  const group=methodGroup(recipe?.method);
  const spark=job&&!job.master?sparkState(job,recipe,state.elapsed):null;
  const control=spark?button(sparkText(group,spark),'spark',job.id,'stove-spark-btn',paused||spark!=='ready',
    'title="可选点睛，错过也照常出菜"'):'';
  const support=job?.master?'食神亲制':job?.helper?STAFF[job.helper].name:index===1&&state.staff.some(m=>m.role==='stove')?'二厨当值':'老铺帮厨';
  return '<article class="well station cooking-station" data-method-group="'+group+'" data-fire="'+phase+'"'+(job?' id="stove-'+job.id+'"':'')+
    (job?.master?' data-master':'')+(spark?' data-spark="'+spark+'"':'')+'>'+(job?.master?masterScroll:'')+
    '<div class="rowline"><h3>'+icon('♨')+station+'</h3><span class="stove-caption">'+fireLabels[phase]+'</span></div>'+
    stoveScene(group,index,job?.master,control)+'<div class="stove-controls"><p class="fine">'+(job?esc(recipe.name)+' · '+recipe.method+' · '+support:support+' · 等待备料')+'</p>'+
    (job?'<div class="stove-readout"><small class="live-heat" id="heat-'+job.id+'"></small></div>'+meter('fire-'+job.id,method.min/fireDoseLimit(method)*100,
      (method.max-method.min)/fireDoseLimit(method)*100):'')+'</div></article>';
}
function ordersView(state,ui) {
  const tables=workTables(state);
  const current=tables.find(table=>table.id===ui.table)??tables[0];
  const queue=page(tables,ui,'table-queue',orderPageSize(ui));
  return '<section class="orders-panel">'+sec('大堂菜签',state.tables.filter(t=>t.status==='waiting').length+' 桌候菜 · 点桌号可指定统筹对象')+
    (current?'<div class="table-queue" role="group" aria-label="选择桌号">'+queue.items.map(table=>
      button('<span class="queue-identity">'+guestPortrait(table,true)+'<span>'+tableName(table)+(state.priorityTable===table.id?' · 急':'')+'</span></span><small id="queue-'+table.id+'">'+
        (table.status==='waiting'?'候菜':table.status==='paid'?'已结':'退席')+'</small>',
        'table',table.id,'queue-ticket '+(table.banquet?'private-pass ':'')+(table.encounter?'encounter-seat ':'')+(current.id===table.id?'active':'ghost'),false,
        'aria-pressed="'+(current.id===table.id)+'"')).join('')+
      '</div>'+queue.controls+tableCard(state,current,ui):'<p class="well muted">暂无菜签，等小二带客入座。</p>')+'</section>';
}
function stoveTabs(state,active) {
  return '<div class="work-tabs stove-tabs" role="group" aria-label="查看炉灶">'+stationNames.slice(0,stoveCount(state)).map((station,index)=>
    button(station+' <small id="mini-stove-'+index+'">空闲</small>','station',String(index),active===index?'active':'ghost',
      false,'aria-pressed="'+(active===index)+'"')).join('')+'</div>';
}
function managementBar(state,ui,paused) {
  const selected=state.tables.find(table=>table.id===ui.target&&table.status==='waiting');
  const order=masterTarget(state,selected?.id);
  const options=state.tables.filter(table=>table.status==='waiting').map(table=>choice(table.id,
    tableName(table)+(table.banquet?' · '+BANQUETS[table.banquet].name:'')+(table.visit?' · 生面孔':''),selected?.id));
  return '<div class="manager-strip" aria-label="掌柜临场指令"><label for="manager-table">统筹对象<select id="manager-table">'+
    choice('','自动择菜',selected?.id??'')+options.join('')+'</select></label><div class="manager-actions">'+
    button('食神亲自掌勺<small id="master-clock"></small>','master',selected?.id,'primary',paused||!order||state.elapsed<state.masterAt,
      'data-available="'+(!!order&&!paused)+'" title="目标菜火候 100，镬气增加。冷却 24 秒"')+
    button('加急此桌<small id="rush-clock"></small>','rush',selected?.id,'ghost',paused||!selected||selected.id===state.priorityTable||state.elapsed<state.rushAt,
      'data-available="'+(!paused&&!!selected&&selected.id!==state.priorityTable)+'" title="优先分配空闲工位，加派人手送料，冷却 5 秒"')+
    button('奉茶安抚<small>'+(selected?.teaAtCourse!==undefined?'已奉茶':'+18 秒')+'</small>','tea',selected?.id,'ghost',
      paused||!selected||selected.teaAtCourse!==undefined,'title="每桌一次，延长等候 18 秒，共用原有赏味时限"')+'</div></div>';
}
function kitchenView(state,ui) {
  if (state.phase!=='service') return hero('kitchen',termLabel(state.day),'后厨与大堂',
    state.phase==='morning'?'案板与炉灶已备好。开堂后，帮厨会自动按菜签出菜。':'大堂散席，灶头已熄。今日详账已送到账房。',
    state.phase==='morning'?'<div class="buttons">'+button('开堂迎客','open','','primary')+duelLink(state)+'</div>':button('查看今日结算','nav','ledger','primary'))+
    sec('开堂怎么做')+'<div class="well stack"><p>清晨备货、调菜单、排班。点开堂迎客，即可观看帮厨做菜、传菜和结账。</p><p>需要助阵时，点选桌号加急或奉茶，也可亲自掌勺提升一道菜。</p></div>';
  const paused=!!servicePause(state.phase,ui);
  const prep=state.jobs.find(job=>job.stage==='prep');
  const prepRecipe=prep&&recipeFor(state,prep);
  const prepStation='<article class="well station prep-station"><h3>'+icon('▦')+'案板</h3>'+
    prepTheater(prepRecipe,prep?.helper)+(prep?'<p class="fine">'+esc(prepRecipe.name)+' · '+(STAFF[prep.helper]?.name??'老铺帮厨')+'</p>'+meter('cut-meter'):
      '<p class="fine">等待下一张菜签</p>')+'</article>';
  const activeStation=Math.min(ui.station,stoveCount(state)-1);
  const stoves=stationNames.slice(0,stoveCount(state)).map((station,index)=>
    !ui.small||index===activeStation?stoveCard(state,station,index,state.jobs.find(job=>job.stage==='cook'&&job.station===index),paused):'').join('');
  const plates=state.jobs.filter(job=>job.stage==='plate').sort((a,b)=>Number(!!b.passUntil)-Number(!!a.passUntil));
  const tray=page(plates,ui,'pass',ui.short?1:2);
  const pass='<article class="well station pass-station"><h3>'+icon('▱')+'传菜台</h3>'+(plates.length?'<div class="stack pass-list">'+tray.items.map(job=>{
    const table=orderTable(state,job);
    const recipe=recipeFor(state,job);
    const estimate=quality(recipe,{day:state.day,freshness:job.fresh,cut:job.cut,fire:job.fire,plate:90,wokBonus:job.master?12:job.toss?.boost},table.guest);
    return '<div class="rowline pass-dish'+(table.banquet?' private-pass':'')+'"><span class="pass-porcelain" id="porcelain-'+job.id+'"'+
      (job.master||estimate.score>=92?' data-luminous':'')+'>'+dishMedallion(recipe.image)+'<span class="dish-steam" aria-hidden="true"><i></i><i></i></span></span>'+
      '<small>'+tableName(table)+' · '+esc(recipe.name)+'<span class="plate-heat" id="plate-heat-'+job.id+'"></span></small>'+
      tag(job.passUntil?'装盘传菜':'等轮到此道','ink')+'</div>'+
      (job.passUntil?meter('pass-meter-'+job.id):'');
  }).join('')+'</div>'+tray.controls:'<p class="fine">按每桌菜签顺序自动传菜</p>')+'</article>';
  const upcoming=nextArrival(state);
  const panel=ui.panels.kitchen??'work';
  const splitBench=ui.small&&ui.low;
  const kitchenTabs=[['work',splitBench?'炉灶':'工位实况']];
  if (splitBench) kitchenTabs.push(['bench','切配与传菜']);
  kitchenTabs.push(['orders','大堂菜签']);
  const settled=state.ledger.tables;
  const seatGoal=PACES[state.pace].waves.length+1;
  const goalText=settled>=seatGoal?'今日目标已达':'今日目标 '+seatGoal+' 桌';
  const serviceCue=upcoming===null?'正在招待到店客人':state.day===1&&!settled?'帮厨自动出菜 · 下一桌':'下一桌';
  const tools='<div class="gamebar'+(paused?' paused-gamebar':'')+'"><div class="service-state"><span class="fine">'+
    (paused?'<strong>营业已暂停</strong>':serviceCue+(upcoming===null?'':' <b id="next-wave"></b> 秒'))+
    '</span><span class="service-sales" data-goal="'+goalText+'" data-met="'+(settled>=seatGoal)+'" style="--seat-progress:'+
      Math.min(100,settled/seatGoal*100)+'%" title="今日席位目标 '+seatGoal+' 桌，私宴与加席也计入已结桌数">'+
      '已结 '+settled+' 桌 · 营收 '+money(state.ledger.sales)+'</span></div>'+
    '<div class="buttons service-controls">'+button(paused?'继续营业':'暂停','pause','',paused?'primary':'ghost')+
    '<div class="speed-options" role="group" aria-label="营业倍速">'+SPEEDS.map(speed=>button(speed+'x','speed',speed,
      state.speed===speed?'active':'ghost',false,'aria-pressed="'+(state.speed===speed)+'"')).join('')+'</div>'+
    button('一键快进收市','fast-forward','','ghost',false,'title="自动完成今天余下客席，再进入晚间账房"')+'</div></div>';
  const nextStreak=STREAK_MILESTONES.find(mark=>mark>state.streak);
  const streakRank=STREAK_MILESTONES.filter(mark=>mark<=state.streak).length;
  const streak='<span class="streak-badge" data-warmth="'+(streakRank?'high':state.streak?'warm':'low')+'" data-rank="'+streakRank+'"'+
    ' title="绝味以上可添旺火。'+(nextStreak?'距下一段连旺 ×'+nextStreak+' 还差 '+(nextStreak-state.streak)+' 道。':'旺火三段已全亮。')+'">'+
    '<svg viewBox="0 0 22 26" aria-hidden="true"><path d="M12 1q2 7 6 11 8 10-6 13Q0 25 2 17q1-4 5-7-1 6 2 6 3-5 3-15z"/>'+
    '<path d="M12 13q0 4 4 7 0 4-5 4-4-1-4-4 1-3 5-7z"/></svg><strong>'+
    (state.streak?'灶火连旺 ×'+state.streak:'炉火初温')+'</strong></span>';
  return '<div class="kitchen-heading">'+hero('kitchen',termLabel(state.day),'后厨与大堂','',houseBanner(state)+streak,true)+tools+'</div>'+
    managementBar(state,ui,paused)+(ui.small?tabs('kitchen',kitchenTabs,panel,'后厨工作区'):'')+
    '<div class="kitchen-grid">'+(!ui.small||panel==='work'?'<section class="kitchen-work">'+
    (ui.small?stoveTabs(state,activeStation):sec('后厨自动运转'))+'<div class="stations'+(state.expanded?' expanded-stations':'')+'">'+stoves+
    (splitBench?'':prepStation+pass)+'</div></section>':'')+
    (ui.small&&panel==='bench'?'<section class="stations">'+prepStation+pass+'</section>':'')+
    (!ui.small||panel==='orders'?ordersView(state,ui):'')+'</div>';
}
export function liveFields(state, root, paused=false) {
  const alerts=[];
  const setText = (node,value) => { if(node&&node.textContent!==String(value)) node.textContent=value; };
  const set = (id,value) => setText(root.querySelector('#'+id),value);
  const fill = (id,value,risk=false) => {
    const node=root.querySelector('#'+id);
    if (!node) return;
    node.style.setProperty('--val',clamp(value)+'%');
    node.classList.toggle('danger',risk);
  };
  const upcoming=nextArrival(state);
  if (upcoming!==null) set('next-wave',Math.max(0,Math.ceil(upcoming-state.elapsed)));
  for (const [action,at,label] of [['master',state.masterAt,'火候满分'],['rush',state.rushAt,'优先出菜']]) {
    const control=root.querySelector('[data-action="'+action+'"]');
    if (!control) continue;
    const wait=Math.max(0,Math.ceil(at-state.elapsed));
    control.disabled=control.dataset.available!=='true'||wait>0;
    set(action+'-clock',wait?wait+' 秒后可用':label);
  }
  for (const table of state.tables.filter(t=>t.status==='waiting')) {
    const left=Math.max(0,table.deadline-state.elapsed);
    set('wait-'+table.id,Math.ceil(left));
    set('queue-'+table.id,Math.ceil(left)+'秒');
    const duration=(table.served?(table.banquet?BANQUETS[table.banquet].gap:table.patience*.74):table.patience)+
      (table.teaAtCourse===table.served?TEA_SECONDS:0);
    fill('patience-'+table.id,left/duration*100,left<=9);
    const guest=root.querySelector('#guest-'+table.id);
    if (guest) {
      const mood=guestMood(table,state.elapsed);
      if (guest.dataset.mood!==mood) {
        guest.dataset.mood=mood;
        set('quote-'+table.id,tableQuote(table,state.jobs.filter(job=>job.table===table.id),state.elapsed));
      }
    }
    const tasting=tastingWindow(table,state.elapsed);
    const indicator=root.querySelector('#tasting-'+table.id);
    if (tasting&&indicator) {
      setText(indicator,tasting.late?'已过御前赏味时限（仍可常规结席）':'御前赏味 · '+tasting.limit+' 秒线');
      indicator.classList.toggle('expired',tasting.late);
    }
  }
  for (const job of state.jobs) {
    if (job.stage==='prep') {
      const p=(state.elapsed-job.at)/Math.max(.01,job.until-job.at);
      fill('cut-meter',p*100);
    } else if (job.stage==='cook') {
      const recipe=recipeFor(state,job);
      const method=METHODS[recipe.method];
      const status=stoveStatus(job,method), warning=status.phase==='warning';
      const spark=sparkState(job,recipe,state.elapsed);
      const mini=root.querySelector('#mini-stove-'+job.station);
      if (mini) {
        setText(mini,job.master?'亲制':spark==='ready'?'点睛':status.phase==='golden'?'金火':Math.max(0,Math.ceil(job.cookUntil-state.elapsed))+'秒');
        mini.dataset.fire=status.phase;
        mini.toggleAttribute('data-spark-ready',spark==='ready'&&!paused);
      }
      const stove=root.querySelector('#stove-'+job.id);
      if (stove&&stove.dataset.fire!==status.phase) {
        stove.dataset.fire=status.phase;
        setText(stove.querySelector('.stove-caption'),fireLabels[status.phase]);
      }
      const sparkButton=stove?.querySelector('.stove-spark-btn');
      if (sparkButton) {
        stove.dataset.spark=spark;
        sparkButton.disabled=paused||spark!=='ready';
        setText(sparkButton,sparkText(methodGroup(recipe.method),spark));
      }
      fill('fire-'+job.id,job.dose/fireDoseLimit(method)*100,warning);
      set('heat-'+job.id,(job.master?'火候 100 · ':'')+Math.max(0,job.cookUntil-state.elapsed).toFixed(1)+' 秒完成');
      if (warning) alerts.push(job.id);
    } else if (job.stage==='plate') {
      if (job.passUntil) fill('pass-meter-'+job.id,(1-(job.passUntil-state.elapsed)/passSeconds(job.passer))*100);
      const node=root.querySelector('#plate-heat-'+job.id);
      if (!node) continue;
      const table=orderTable(state,job);
      const threshold=BANQUETS[table.banquet]?.perfection?.heat??null;
      const heat=plateHeat(job,state.elapsed,threshold);
      root.querySelector('#porcelain-'+job.id)?.style.setProperty('--steam-strength',clamp((heat.fire-48)/50,.12,1));
      setText(node,'离火 '+heat.seconds.toFixed(1)+' 秒 · 火候 '+(Math.floor(heat.fire*10)/10).toFixed(1));
      node.classList.toggle('expired',heat.warning);
      node.title=heat.warning?'低于御宴火候 '+threshold+' 线':'离火后的实测火候预估';
    }
  }
  return alerts;
}
export const starterDraft = () => ({name:'',region:'川菜',main:'chicken',side:'greens',season:'chili',method:'爆',course:1,salt:5,sweet:5,acid:7,oil:7,price:42,enabled:true});
function labView(state,ui) {
  const d=ui.draft;
  const current=ui.panels.lab??'recipe';
  const header=head('研味室工坊','选一味起手，按客群口味微调，再开小灶试菜。')+
    tabs('lab',ui.small?[['recipe','配方'],['seasoning','调味'],['chart','图谱'],['regions','菜系']]:
      [['recipe','试菜'],['regions','菜系']],!ui.small&&current!=='regions'?'recipe':current,'研味室分区');
  if (current==='regions') {
    const regions=page(Object.entries(REGIONS),ui,'regions',ui.low?4:ui.small?6:8);
    return header+'<div class="menu-grid region-grid">'+regions.items.map(([key,r])=>'<div class="well rowline"><div><h3>'+
      key+'</h3><p>'+r.note+'</p></div>'+tag(r.unlock>state.day?'第 '+r.unlock+' 日':'已开','ink')+'</div>').join('')+'</div>'+regions.controls;
  }
  const select=(field,label,values)=>'<label class="form-line">'+label+'<select name="'+field+'">'+values.join('')+'</select></label>';
  const goods=key=>Object.entries(GOODS).map(([id,g])=>choice(id,g.name,d[key]));
  const levels=[['salt','盐'],['sweet','糖'],['acid','醋'],['oil','油']].map(([key,label])=>'<label class="range">'+label+
    '<input name="'+key+'" type="range" min="0" max="10" value="'+d[key]+'"><output id="val-'+key+'">'+d[key]+'</output></label>').join('');
  const fields='<div class="fields"><label class="form-line wide">新菜名<input name="name" maxlength="16" required placeholder="给这道菜起个名字" value="'+esc(d.name)+'"></label>'+
    select('region','菜系',Object.entries(REGIONS).map(([k,r])=>choice(k,k+(r.unlock>state.day?' · 第 '+r.unlock+' 日':''),d.region,r.unlock>state.day)))+
    select('method','技法',Object.keys(METHODS).map(m=>choice(m,m,d.method)))+select('main','主料',goods('main'))+select('side','辅料',goods('side'))+
    select('season','核心调料',Object.entries(SEASONINGS).map(([k,s])=>choice(k,s.name,d.season)))+
    select('course','席面次序',COURSES.map((c,i)=>choice(i,c,Number(d.course))))+'</div>';
  const seasoning='<div class="ranges">'+levels+'</div><div class="lab-trade"><label class="form-line">挂牌价<input name="price" type="number" min="8" max="168" required value="'+esc(d.price)+'"></label>'+
    '<label><input type="checkbox" name="enabled" '+(d.enabled?'checked':'')+'> 试菜后立即挂牌</label></div>';
  const signature=signatureRecipes(state)[0];
  const chart='<section class="well lab-chart"><div class="lab-chart-tools"><label class="form-line lab-taster">试味客群<select id="guest-profile">'+
    Object.entries(GUESTS).map(([k,g])=>choice(k,g.name,ui.guest)).join('')+'</select></label>'+
    '<label class="lab-overlay-toggle"><input type="checkbox" id="lab-compare"'+(ui.compareSignature&&signature?' checked':'')+disabled(!signature)+'>'+
      (signature?'叠映本店最高招牌':'尚无招牌可叠映')+'</label></div>'+
    '<canvas id="radar" class="chart" width="310" height="310" role="img" aria-label="七维风味雷达图"></canvas><div id="preview-lab"></div></section>';
  const presets='<div class="lab-presets" role="group" aria-label="风味预设">'+Object.entries(LAB_PRESETS).map(([key,preset])=>
    button(preset.label,'lab-preset',key,ui.labPreset===key?'active':'ghost',false,
      'aria-pressed="'+(ui.labPreset===key)+'"')).join('')+'</div>';
  const finish='<div class="lab-submit"><p class="fine">清晨可试菜，耗主辅料各 1 份与 ¥16。</p>'+
    '<button class="btn primary" type="submit"'+disabled(state.phase!=='morning')+'>试菜定谱 · ¥16</button></div>';
  const form='<form class="well lab-form" data-form="research" id="research">'+presets+
    (ui.small?'<p id="lab-quick-score" class="lab-quick-score"></p>':'')+
    (!ui.small?fields+seasoning:current==='recipe'?fields:seasoning)+finish+'</form>';
  return header+'<div class="lab">'+(!ui.small?form+chart:current==='chart'?chart:form)+'</div>';
}
export function drawLab(root,ui,state) {
  for (const key of ['salt','sweet','acid','oil']) {
    const output=root.querySelector('#val-'+key);
    if (output) output.value=ui.draft[key];
  }
  const cvs=root.querySelector('#radar');
  const quick=root.querySelector('#lab-quick-score');
  if (!cvs&&!quick) return;
  const report=labReport(state,ui.draft,ui.guest);
  const test=report.sample;
  const marker=target=>target.name+' '+target.score+' · '+(target.remaining?'差 '+target.remaining+' 分':'已达标');
  if (quick) quick.textContent='预计 '+test.score+' 分 · '+marker(report.thresholds.find(target=>target.remaining)??report.thresholds[1]);
  if (!cvs) return;
  const signature=ui.compareSignature?signatureRecipes(state)[0]:null;
  drawRadar(cvs,report.profile,GUESTS[ui.guest].target,signature);
  root.querySelector('#preview-lab').innerHTML='<div class="lab-legend"><span>● 预计风味</span><span>┄ 客群偏好</span>'+
    (signature?'<span class="lab-radar-signature">┈ '+esc(signature.name)+'</span>':'')+'</div>'+
    '<p>预计 '+test.grade+' <strong class="summary-label">'+test.score+' 分</strong> · '+GUESTS[ui.guest].name+'契合 '+test.fit+'%</p>'+
    '<div class="lab-targets">'+report.thresholds.map(target=>tag(marker(target),target.remaining?'':'good')).join('')+'</div>'+
    '<ol class="lab-diagnosis" aria-label="大厨试味口诀"><li>'+esc(report.advice)+'</li><li>'+esc(report.style)+'</li>'+
    (!report.stocked?'<li>库存不足，暂按 95 鲜度预估。</li>':seasonalRecipe(ui.draft,state.day)?'<li>用料当旬，鲜香已计入预估。</li>':'')+'</ol>';
}
function drawRadar(cvs,profile,target,signature) {
  const ctx=cvs.getContext('2d'), mid=155, radius=100;
  if (!ctx) return;
  const ringColor=target?'#654a38':'#b89972';
  const point=(i,value)=>[mid+Math.sin(i*Math.PI*2/7)*radius*value/100,mid-Math.cos(i*Math.PI*2/7)*radius*value/100];
  function polygon(points,stroke,fill) {
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    ctx.strokeStyle=stroke;ctx.stroke();
  }
  ctx.clearRect(0,0,310,310);
  ctx.lineWidth=1;
  for (const ring of [20,40,60,80,100]) polygon(FLAVORS.map((_,i)=>point(i,ring)),ringColor);
  FLAVORS.forEach((label,i)=>{
    const [x,y]=point(i,100),[tx,ty]=point(i,128);
    ctx.beginPath();ctx.moveTo(mid,mid);ctx.lineTo(x,y);ctx.strokeStyle=ringColor;ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='14px Microsoft YaHei UI, sans-serif';ctx.fillStyle=target?'#f7dbad':'#563526';
    ctx.fillText(label+' '+profile[i],tx,ty);
  });
  if (target) {
    ctx.setLineDash([4,3]);
    polygon(target.map((v,i)=>point(i,v)),'#adc983','#8ded7613');
  }
  ctx.setLineDash([]);ctx.lineWidth=2;
  polygon(profile.map((v,i)=>point(i,v)),target?'#eab466':'#9d3628',target?'#e1a04842':'#a5483a32');
  if (signature) {
    ctx.lineWidth=1.5;
    ctx.setLineDash([2,3]);
    polygon(signature.signature.profile.map((v,i)=>point(i,v)),'#8ce4d6');
    ctx.setLineDash([]);
  }
  cvs.setAttribute('aria-label','七味 '+FLAVORS.map((f,i)=>f+' '+profile[i]).join('、')+'。'+(target?'虚线为客群偏好。':'')+
    (signature?'青色点线为本店招牌「'+signature.name+'」。':''));
}
export function labTrialContents(kind,{recipe,report}) {
  const {score,grade}=report.sample;
  if (kind==='lab-feedback') return '<div class="dialog-top"><h2 id="dialog-title">试味手记</h2>'+
    button('继续研味','dismiss','','ghost',false,'autofocus')+'</div>'+
    '<section class="lab-feedback"><div class="lab-feedback-score"><span>'+esc(recipe.name)+'</span><strong>'+score+' <small>分 · '+grade+'</small></strong></div>'+
    '<p class="lab-next-mark">距绝味入榜还差 '+(83-score)+' 分。</p><p>'+esc(report.advice)+'</p><p class="fine">'+esc(report.style)+'</p></section>';
  return '<div class="dialog-top"><h2 id="dialog-title">小灶试烹</h2>'+button('跳过揭盖','lab-skip','','ghost',false,'autofocus')+'</div>'+
    '<div class="trial-theater"><div class="trial-halo"></div><div class="trial-steam"><i></i><i></i><i></i></div>'+
    '<svg viewBox="0 0 270 150" class="trial-pot" aria-hidden="true"><ellipse cx="135" cy="129" rx="97" ry="10" fill="#190e0c"/>'+
    '<path d="M42 86h186l-23 36q-70 17-140 0z" fill="#92543b" stroke="#efb677" stroke-width="2"/>'+
    '<path d="M62 104q73 19 146 0m-139 13q66 14 132 0" fill="none" stroke="#63372d" stroke-width="3"/>'+
    '<ellipse cx="135" cy="86" rx="94" ry="18" fill="#4e2921" stroke="#d9a16b" stroke-width="2"/>'+
    '<g class="trial-lid"><path d="M42 83q14-34 93-33 77-1 93 33-94 29-186 0z" fill="#c58d57" stroke="#ffe1a1" stroke-width="2"/>'+
    '<path d="M51 80q83 22 168 0m-95-30v-9q11-8 22 0v9" fill="none" stroke="#784b32" stroke-width="4"/></g></svg>'+
    '<div class="trial-score" data-merit="'+trialMerit(score)+'"><strong>'+score+' 分</strong><small>'+grade+(score>=83?' · 入榜':'')+'</small></div></div><p class="trial-name">'+esc(recipe.name)+'</p>';
}
const trialMerit=score=>score>=92?'heirloom':score>=83?'excellent':'standard';
export function drawShowcase(dialog,recipe) {
  const canvas=dialog.querySelector('#signature-radar');
  if (canvas&&recipe?.signature) drawRadar(canvas,recipe.signature.profile);
}
export function codexContents(ui) {
  const {recipes,milestones}=ui.codexBook;
  const region=ui.codexRegion??'all';
  const filtered=region==='all'?recipes:recipes.filter(recipe=>recipe.region===region);
  const shown=page(filtered,ui,'codex',1);
  const recipe=shown.items[0];
  const sets=new Set(recipes.filter(entry=>entry.signature.score>=92).map(entry=>entry.region));
  const labels=[milestones.local?'城南名店':'',milestones.crowned?'天下食神 · 一品名楼':''].filter(Boolean);
  return '<article class="codex-sheet"><div class="dialog-top"><h2 id="dialog-title">随园食单</h2>'+button('关上','dismiss','','ghost')+'</div>'+
    '<div class="codex-tools"><label for="codex-region">菜系</label><select id="codex-region">'+choice('all','全部',region)+
    Object.keys(REGIONS).map(key=>choice(key,key,region)).join('')+'</select><p>珍藏 '+recipes.length+' 道 · 传世菜系 '+sets.size+' / '+Object.keys(REGIONS).length+'</p></div>'+
    '<p class="codex-honors">'+(labels.length?labels.map(label=>tag(label)).join(''): '里程碑尚待题名')+'</p>'+
    (ui.codexBlocked?'<p>食单暂不可写，本页仍可查看已载入的藏品。</p>':'')+
    (recipe?'<section class="codex-entry"><div class="codex-heading"><h3>'+esc(recipe.name)+'</h3><span>'+gradeFor(recipe.signature.score)+' · '+recipe.signature.score+' 分</span></div>'+
      '<div class="codex-pictures"><div class="signature-plate pos'+Math.max(0,dishKeys.indexOf(recipe.image))+'" role="img" aria-label="'+GOODS[recipe.main].name+'工笔图"></div>'+
      '<canvas id="codex-radar" width="310" height="310" role="img" aria-label="七味图印"></canvas></div>'+
      '<p>'+recipe.region+' · '+recipe.method+' · '+seasonFor(recipe.signature.day).name+(seasonalRecipe(recipe,recipe.signature.day)?'旬味':'')+'</p>'+
      '<p>'+GOODS[recipe.main].name+' · '+GOODS[recipe.side].name+' · '+SEASONINGS[recipe.season].name+'</p>'+
      '<p>咸 '+recipe.salt+' · 甜 '+recipe.sweet+' · 酸 '+recipe.acid+' · 油 '+recipe.oil+'</p></section>':
      '<p class="codex-empty">'+(region==='all'?'研味评为绝味或传世珍馐，方可入册。':'这门菜系尚无藏品。')+'</p>')+
    shown.controls+'</article>';
}
export function drawCodex(dialog,ui) {
  const canvas=dialog.querySelector('#codex-radar');
  if (!canvas) return;
  const region=ui.codexRegion??'all';
  const entries=ui.codexBook.recipes.filter(recipe=>region==='all'||recipe.region===region);
  const recipe=page(entries,ui,'codex',1).items[0];
  drawRadar(canvas,recipe.signature.profile);
}
function showcaseCard(state,recipe) {
  const {signature}=recipe;
  const grade=gradeFor(signature.score);
  const position=dishKeys.indexOf(recipe.image);
  return '<article class="showcase-sheet"><header class="showcase-top"><p>'+houseName(state)+' <span>·</span> 工笔名鉴</p>'+
    button('合上名鉴','dismiss','','showcase-close',false,'autofocus')+'</header>'+
    '<div class="showcase-tabs" role="group" aria-label="名鉴分区">'+
    button('菜图','showcase-pane','art','active',false,'aria-pressed="true"')+
    button('七味','showcase-pane','flavor','ghost',false,'aria-pressed="false"')+'</div>'+
    '<div class="showcase-content"><figure><div class="signature-plate pos'+position+'" role="img" aria-label="'+esc(GOODS[recipe.main].name)+'主题工笔菜肴图"></div>'+
    '<figcaption>'+recipe.region+' · '+GOODS[recipe.main].name+' · '+recipe.method+'</figcaption></figure>'+
    '<div class="showcase-story"><div class="showcase-heading" data-merit="'+trialMerit(signature.score)+'"><div><p class="signature-grade">'+grade+' <strong>'+signature.score+' 分</strong></p><h2 id="dialog-title">'+esc(recipe.name)+'</h2></div>'+
    '<span class="signature-seal" aria-label="食神亲制"><span>食神</span><span>亲制</span></span></div>'+
    '<div class="signature-chart"><h3>七味图印</h3><canvas id="signature-radar" width="310" height="310" class="chart" role="img" aria-label="七维风味雷达图"></canvas></div>'+
    '<p class="inscription">一味得真，百席传香。</p><p class="signature-credit">'+(state.expanded?'望江':'城南')+'掌柜谨题 · 第 '+signature.day+' 日</p>'+
    '<p class="signature-booking">'+(recipe.enabled?'已入招牌菜榜 · 贵客包桌席金 '+money(signaturePremium(signature.score)):'已入招牌菜榜 · 菜牌挂牌后可接包桌')+'</p>'+
    '</div></div></article>';
}
function staffView(state,ui) {
  const staff=page(Object.entries(STAFF),ui,'staff',ui.small&&ui.short&&!ui.wideShort?(ui.tiny?1:2):3);
  return head('酒楼班底','晨间招募、结薪与排班。每个工位只能安排一人。')+'<div class="staff-grid">'+staff.items.map(([key,member])=>{
    const hired=state.staff.find(m=>m.key===key);
    return '<article class="well staff-card"><div class="rowline"><h3>'+member.name+' · '+member.title+'</h3>'+tag(hired?'在册 · '+STAFF_ROLES[hired.role]:'待招募',hired?'good':'ink')+'</div>'+
      '<p class="fine">'+member.note+' 每日薪酬 '+money(member.salary)+'。</p><div class="buttons">'+(hired?Object.entries(STAFF_ROLES).filter(([id])=>id!=='stove'||member.auto)
        .map(([id,name])=>button(name,'assign',key,hired.role===id?'active':'ghost',state.phase!=='morning','data-role="'+id+'" aria-pressed="'+(hired.role===id)+'"')).join('')+
        button('结薪遣散','release',key,'danger',state.phase!=='morning'):button('招募 · '+money(member.hire),'hire',key,'primary',state.phase!=='morning'||state.cash<member.hire))+'</div></article>';
  }).join('')+'</div>'+staff.controls;
}
function ledgerView(state,ui) {
  const l=state.ledger;
  const options=[['overview','总览'],['room',state.expanded?'宴帖':'扩建'],['details','明细'],['history','历日'],['news','见闻']];
  if (state.day>=DUEL.firstDay) options.push(['duel','斗菜']);
  const current=ui.panels.ledger??'overview';
  const heading=head('账房与商情',houseName(state)+' · '+termLabel(state.day),
    state.phase==='night'?button('翌日赴市','next','','primary'):'')+
    tabs('ledger',options,current,'账房分区');
  if (current==='room') return heading+expansionView(state,ui);
  if (current==='duel') return heading+duelView(state);
  if (current==='history') {
    const days=page(state.history,ui,'history',ui.low?3:ui.short?4:6);
    return heading+'<div class="stack history-page">'+(days.items.map(day=>'<article class="well rowline day-card"><h3>第 '+day.day+
      ' 日</h3><span class="fine">'+day.tables+' 桌结账 · 声望 '+day.rep+'</span><strong>'+money(day.net)+'</strong></article>').join('')||
      '<div class="well fine">首次打烊后留下记录。</div>')+'</div>'+days.controls;
  }
  if (current==='news') {
    const notes=page(state.notes,ui,'news',ui.low?3:ui.small?5:6);
    return heading+'<ul class="well log">'+notes.items.map(n=>'<li>第 '+n.day+' 日 · '+esc(n.text)+'</li>').join('')+'</ul>'+notes.controls;
  }
  if (current==='details') {
    const lines=[['正席营收',l.sales],['其中慕名包桌席金',l.premiums],['其中雅间宴席营收',l.banquetSales],['菜品赏钱',l.tips],
      ['其中雅间赏钱',l.banquetTips],['市场采购',l.purchases],['租金与薪酬',l.rent+l.wages],['修葺扩建',l.construction],
      ['招募、研味与应对',l.defense+l.hiring+l.experiments],['调料与退席开支',l.losses],['当日现金净流',netCash(l)],['领用菜料账面成本',l.foodCost]]
      .map(([label,n])=>[label,money(n)]);
    if (l.duelStake) lines.push(['斗菜押注',money(l.duelStake)]);
    if (l.duelPrize) lines.push(['斗菜彩头',money(l.duelPrize)]);
    lines.push(['结账 / 退席',l.tables+' 桌 / '+l.walkouts+' 桌'],['晨间报废',l.spoiled+' 份']);
    const shown=page(lines,ui,'ledger-details',ui.low?5:ui.small?8:14);
    const render=items=>'<dl class="well report-lines">'+items.map(([label,value])=>info(label,value)).join('')+'</dl>';
    return heading+'<div class="details-grid">'+(ui.small?render(shown.items):render(shown.items.slice(0,7))+
      (!ui.small&&shown.items.length>7?render(shown.items.slice(7)):''))+'</div>'+shown.controls;
  }
  return heading+'<div class="results"><div class="result-box"><small>账面净流</small><strong>'+money(netCash(l))+
    '</strong></div><div class="result-box"><small>结账 / 退席</small><strong>'+l.tables+' / '+l.walkouts+'</strong></div>'+
    '<div class="result-box"><small>金字招牌</small><strong>'+(state.gold?'已挂':'待评鉴')+'</strong></div></div>'+
    (coronationUnlocked(state)?coronationView(state):
      '<div class="well"><h3>'+(state.won?'城南名店 · 已达成':'城南名店')+'</h3><p class="fine">金字招牌、声望 78、现金 ¥1,500 三项齐备时，酒楼立足城南。暗访从第 4 日起可能到店。</p></div>');
}
function coronationView(state) {
  if (state.crownedDay) return '<section class="well honor-card"><div><h3>天下食神 · 一品名楼</h3>'+
    '<p class="fine">望江名楼第 '+state.crownedDay+' 日获赐碑文。</p></div>'+button('查看碑文','honor','','primary')+'</section>';
  const targets=coronationProgress(state);
  return '<section class="well coronation"><div class="rowline"><h3>御赐钦差宴 · 食神加冕</h3>'+
    button('查看宴帖','ledger-room','','quiet')+'</div><ul>'+targets.map(point=>{
    const met=point.value>=point.target;
    const value=point.money?money(point.value)+' / '+money(point.target):point.label==='御宴完美结席'?(met?'已通过':'待品鉴'):point.value+' / '+point.target;
    return '<li class="'+(met?'met':'')+'"><span>'+point.label+'</span><strong>'+value+'</strong></li>';
  }).join('')+'</ul></section>';
}
function expansionView(state,ui) {
  if (!state.expanded) {
    return sec('修葺扩建','清晨在账房动工，扩建后每日增加 '+money(EXPANSION.upkeep)+' 开支。')+
      '<section class="well expansion-card"><div class="rowline"><div><h3>城南老铺 → 望江名楼</h3><p>开设听雨轩雅间，同步启用第三口灶。</p></div>'+
      button('修葺扩建 · '+money(EXPANSION.cost),'expand','','primary',!canExpand(state))+'</div><div class="buttons">'+
      tag('账房 '+money(state.cash)+' / '+money(EXPANSION.cash),state.cash>=EXPANSION.cash?'good':'ink')+
      tag('声望 '+state.rep+' / '+EXPANSION.reputation,state.rep>=EXPANSION.reputation?'good':'ink')+'</div></section>';
  }
  const booking=state.banquet;
  const permits=page(Object.entries(BANQUETS),ui,'banquets',ui.small?(ui.wideShort||!ui.short?2:1):4);
  return sec('听雨轩宴帖','每日接一帖。接帖后冷库留货，宴价锁定。',tag('官绅声望 '+state.standing,'warn'))+
    (booking?'<section class="well private-summary"><div class="rowline"><h3><span class="private-mark">雅</span>'+
      BANQUETS[booking.type].name+'</h3>'+tag(banquetStatus[booking.status],'warn')+'</div>'+
      '<p class="fine">宴价 '+money(booking.total)+' · '+booking.menu.map(id=>esc(state.recipes.find(r=>r.id===id).name)).join(' · ')+'</p>'+
      (state.phase==='morning'?button('退回请帖','cancel-banquet','','ghost'):'')+'</section>':'<div class="banquet-grid">'+
      permits.items.map(([key,contract])=>{
        const blockers=banquetBlockers(state,contract);
        const royal=!!contract.perfection;
        return '<article class="well private-summary banquet-card'+(royal?' royal-card':'')+'"><h3><span class="private-mark">'+(royal?'御':'雅')+'</span>'+
          contract.name+'</h3><p>'+banquetRequirements(contract)+'</p>'+
          '<small class="'+(blockers.length?'banquet-blockers':'')+'">'+(blockers.length?blockers.join(' · '):banquetCondition(contract))+'</small>'+
          '<div class="banquet-reward"><span>席金 '+money(contract.fee)+'</span><span>最高赏钱 '+money(banquetTip(contract,state.standing))+'</span></div>'+
          button(blockers.length?'尚需备席':'拟订席单','banquet-dialog',key,'primary',state.phase!=='morning'||blockers.length>0)+'</article>';
      }).join('')+'</div>'+permits.controls);
}
function banquetCondition(contract) {
  return '须有'+signatureGrade(contract)+'招牌菜'+(contract.seasonal?'与本节气旬味菜':'');
}
function banquetOption(state,recipe,remaining) {
  const ingredients=Object.entries(needs(recipe)).map(([good,qty])=>
    GOODS[good].name+'×'+qty+(remaining[good]<0?' 缺 '+(-remaining[good]):' 余 '+remaining[good])).join(' / ');
  const labels=[recipe.name,money(recipe.price),recipe.signature&&gradeFor(recipe.signature.score),seasonalRecipe(recipe,state.day)&&'旬味',ingredients];
  return labels.filter(Boolean).join(' · ');
}
function banquetDialog(state,key) {
  if (!state.expanded||!Object.hasOwn(BANQUETS,key)) return '';
  const contract=BANQUETS[key];
  if (!banquetUnlocked(contract,state)) return '';
  const timeAt=time({...state,phase:'service',elapsed:contract.at});
  const available=banquetStock(state,false);
  const rules=contract.perfection;
  const pacing=rules?'丰泰楼与暗访评委共出御宴题。完美结席需满意度 '+rules.score+'、单菜 '+rules.dish+'、火候 '+rules.heat+'，续菜间隔至多 '+rules.interval+' 秒。':
    '首道上桌后，每 '+contract.gap+' 秒内须续上一道。汤品采用煨或炖的大菜。';
  const fields=contract.slots.map((slot,i)=>{
    const recipes=banquetCandidates(state,slot);
    const options=recipes.map(r=>choice(r.id,banquetOption(state,r,available),'')).join('');
    return '<label class="form-line"><span>第 '+(i+1)+' 道 · '+BANQUET_COURSES[slot]+'</span><select name="dish" required>'+
      choice('','请选择已挂牌的菜','',true)+options+'</select></label>';
  }).join('');
  return '<div class="dialog-top"><h2 id="dialog-title">听雨轩 · '+contract.name+'</h2>'+button('关上','dismiss','','ghost')+'</div>'+
    '<form class="modal-form banquet-form" data-form="book-banquet" data-key="'+key+'"><p class="banquet-intro">'+timeAt+' 开席 · '+banquetRequirements(contract)+
    ' · '+banquetCondition(contract)+'。同一席不重复点菜。</p><div class="banquet-fields">'+fields+'</div>'+
    '<div class="banquet-balance"><p class="banquet-rules">'+pacing+'</p>'+
    '<p class="banquet-preview" aria-live="polite">选菜时更新冷库余量与宴价。</p>'+
    '<ul class="banquet-ingredients" aria-label="全席原料占用与剩余"></ul>'+
    '<button type="submit" class="btn primary" disabled>确认接帖</button></div></form>';
}
export function updateBanquetPreview(state,form) {
  const selects=[...form.querySelectorAll('select[name="dish"]')];
  const menu=selects.map(select=>select.value);
  const usage=banquetIngredients(state,menu);
  const recipes=new Map(state.recipes.map(r=>[r.id,r]));
  selects.forEach((select,index)=>{
    for (const option of select.options) {
      const recipe=recipes.get(option.value);
      if (recipe) option.textContent=banquetOption(state,recipe,usage.before[index]);
    }
  });
  const checked=menu.every(Boolean)?checkBanquet(state,form.dataset.key,menu):null;
  const shortage=usage.totals.some(item=>item.remaining<0);
  form.querySelector('.banquet-preview').textContent=checked
    ? checked.shortages?'已标出缺货原料。':checked.error??('席菜与用料已核验 · 宴价 '+money(checked.total)+'。')
    : shortage?'已标出缺货原料，可换菜或补货。':'选菜时更新冷库余量与宴价。';
  form.querySelector('.banquet-ingredients').innerHTML=usage.totals.map(({good,used,remaining})=>
    '<li class="'+(remaining<0?'ingredient-short':'')+'"><span>'+GOODS[good].name+'</span><small>占 '+used+' · '+
      (remaining<0?'缺 '+(-remaining):'余 '+remaining)+'</small></li>').join('');
  form.querySelector('button[type="submit"]').disabled=!checked||!!checked.error;
}
const screens={market:marketView,kitchen:kitchenView,menu:menuView,lab:labView,staff:staffView,ledger:ledgerView};
const morningActions={market:'采买与竞价',menu:'调价与挂牌',lab:'试菜定谱',staff:'招募与排班',ledger:'扩建、接帖与商战应对'};
export const showServiceNotice = (state,ui) => state.phase==='service'&&ui.view!=='kitchen'&&
  (ui.view!=='ledger'||(ui.panels.ledger??'overview')!=='overview');
export function renderView(state,ui) {
  const actions=morningActions[ui.view];
  const notice=showServiceNotice(state,ui)&&actions?
    '<aside class="service-notice" aria-label="营业提醒"><p><strong>当前正在营业</strong><span>'+actions+'请于清晨 05:00 开堂前进行。</span></p>'+
    button('回到营业界面','return-kitchen','','primary')+'</aside>':'';
  return notice+screens[ui.view](state,ui);
}
export function dialogContents(kind,state,key) {
  if (kind==='banquet-dialog') return banquetDialog(state,key);
  if (kind==='honor'&&state.crownedDay) return '<div class="dialog-top"><h2 id="dialog-title">御赐碑文</h2>'+
    button('继续经营','dismiss','','ghost')+'</div><div class="honor-inscription"><strong>天下食神 · 一品名楼</strong>'+
    '<p>望江名楼以四时之味成席，御前斗菜获钦差与评委共鉴。第 '+state.crownedDay+' 日受此赐额。</p></div>';
  if (kind==='showcase') {
    const recipe=state.recipes.find(r=>r.id===key&&r.signature);
    return recipe?showcaseCard(state,recipe):'';
  }
  if (kind==='restart') return '<div class="dialog-top"><h2 id="dialog-title">重开酒楼</h2>'+button('返回','dismiss','','ghost')+'</div><div class="stack"><p>当前经营存档将覆盖，从第 1 日清晨重新开张。随园食单继续保留。</p>'+button('确认从头经营','restart-now','','danger')+'</div>';
  if (kind==='help') return '<div class="dialog-top"><h2 id="dialog-title">掌柜指南</h2>'+button('关上','dismiss','','ghost')+'</div><div class="stack"><p>清晨在早市、菜牌、研味室与班底备好食材、菜单和人手，然后点「开堂迎客」看帮厨自动出菜收钱。</p><p>需要时派食神掌勺、点桌加急或奉茶，也可选倍速或快进收市，打烊盘账后点「翌日赴市」。</p>'+button('重开酒楼','restart','','danger')+'</div>';
  const lot=offer(state,key),g=GOODS[key];
  if (!lot||!g) return '';
  const isBid=kind==='bid-dialog';
  const remaining=lot.retailRemaining;
  const max=Math.min(remaining,Math.floor(state.cash/lot.retailPrice));
  return '<div class="dialog-top"><h2 id="dialog-title">'+(isBid?'递价':'零买')+' · '+g.name+'</h2>'+button('关上','dismiss','','ghost')+'</div><form class="modal-form" data-form="'+(isBid?'bid':'retail')+'" data-key="'+key+'">'+
    '<p>'+(isBid?'整批 '+lot.qty+' 份。起拍 '+money(lot.opening)+'，遇同价同行优先。'+(state.scouted?' 盘口 '+money(lot.benchmark)+'。':''):'单份 '+money(lot.retailPrice)+'，零买鲜度 89%，尚余 '+remaining+' 份。')+'</p>'+
    '<label class="form-line">'+(isBid?'整批报价（元）':'零买份数')+'<input type="number" name="value" autofocus required step="1" value="'+(isBid?lot.opening:max>0?1:0)+'" min="'+(isBid?lot.opening:1)+'" max="'+(isBid?state.cash:max)+'"></label>'+
    '<button class="btn primary" type="submit"'+disabled(isBid?state.cash<lot.opening:max<1)+'>'+(isBid?'确认递价':'确认买入')+'</button></form>';
}
