export const dishKeys=['kung','grouper','smoked','lion'];
export const dishMedallion=image => '<span aria-hidden="true" class="dish-medallion pos'+Math.max(0,dishKeys.indexOf(image))+'"></span>';

export function guestRole(table) {
  return table.banquet?'banquet':table.visit?'visit':table.critic?'critic':table.signature?'signature':table.encounter??table.guest;
}

const designs={
  office:{
    colors:['#bad0bc','#64847b','#d0e2cf','#efd0a1'], name:'青衫书生',
    hat:'<path fill="#263f40" d="M23 29 24 15l9 1 4-9 19 1 3 8 11-1-1 13-12 2-21-1z"/><path d="m38 15 17 0m-21 8 26 0" fill="none" stroke="#78998c"/>',
    prop:'<path fill="#efd8ac" d="m67 88-9-25 7-5 12 23z"/><path d="m61 64 6-3m-1 11 5-3" stroke="#967454"/>',
    lines:['容我翻两页书，这席慢慢品。','还赶着回书斋，劳烦伙计瞧一眼。','这味下饭，正合我意。'],
  },
  gourmet:{
    colors:['#9b6a48','#604333','#e1ad70','#dfac7e'], name:'长髯老饕',
    hat:'<path fill="#504037" d="M25 33q-4-9 7-18l5-8 17 1 6 8q9 8 8 17l-10-5-26 2z"/><path fill="none" stroke="#a48355" d="M33 19q13-5 28 0"/>',
    beard:'<path fill="#4c4037" d="M29 48q4 6 12 5l5 4 6-4q7 0 11-5l-3 14-12 13-15-12z"/><path d="m39 58 7 12m7-12-2 11" fill="none" stroke="#a58a6a"/>',
    prop:'<path d="m71 83 7-24m-2 25 7-24" fill="none" stroke="#d8af68" stroke-width="2"/>',
    lines:['我先闻这一灶的香气。','菜还没来，茶碟都瞧熟喽。','火候收得漂亮，入口有回味。'],
  },
  wellness:{
    colors:['#769575','#3d6651','#cecf9c','#e9c79d'], name:'折扇养生士',
    hat:'<path fill="#31574c" d="m25 32 4-14 7-5 9-7 9 2 4 6 8 8 2 10-11-5-20 2z"/><path d="M38 14q9 7 19 0" fill="none" stroke="#a2bb87"/>',
    prop:'<path fill="#e6d5a0" d="M63 83 56 62q18-15 32 1z"/><path d="m63 82 4-24m-4 24 12-24m-12 24 19-21" fill="none" stroke="#92744b"/>',
    lines:['清鲜最宜，淡些也好。','腹中已催了两遍，劳驾。','一口鲜到心里，正是本味。'],
  },
  visit:{
    colors:['#536779','#303748','#bfc5ab','#e1b289'], name:'暗访隐士',
    hat:'<path fill="#252a36" d="M16 33q9-7 14-18 13-12 25-4 8 6 12 15l12 6q-26 7-63 1z"/><path d="m27 29 38-1" stroke="#87949a"/>',
    prop:'<path fill="#bdac75" d="m68 65 7-5 7 6-2 9-9 1z"/><path d="m73 68 4 4m0-5-4 5" stroke="#63482d"/>',
    lines:['先上席便是，我自有分寸。','这道续得太慢，我可记下了。','这一手，有评鉴的分量。'],
  },
  critic:{
    colors:['#635662','#332832','#aa7975','#dab18d'], name:'冷眼挑刺客',
    hat:'<path fill="#302938" d="m22 32 4-16 11-4 19-1 12 9 4 13-12-4-23-1z"/><path fill="none" stroke="#a37172" d="m36 20 21-1"/>',
    prop:'<path fill="#562d37" d="m68 69 11-4 5 15-11 4z"/><path d="m72 71 7 8m-5-9 5-1" stroke="#c2867a"/>',
    lines:['我倒要瞧瞧，这家究竟有几分本事。','半晌不见一盘？好大的架子。','罢了，这口着实挑不出刺。'],
  },
  signature:{
    colors:['#a95042','#743b31','#f1c778','#f2c19a'], name:'锦袍贵客',
    hat:'<path fill="#66382e" d="m24 32-4-10 12-10 13-5 14 5 12 11-3 10-17-4-17 2z"/><path fill="#dfb56d" d="m44 10 5 0 3 9-6 4-6-5z"/><path d="m26 25 15-3m10 0 16 3" stroke="#dfb56d"/>',
    prop:'<path fill="#e7bf79" d="m65 77 8-5 9 3-3 8-12 1z"/><path d="m70 78 6-2" stroke="#946439"/>',
    lines:['特来讨一箸招牌，久闻大名。','众人都伸长了脖子，可别叫我白来。','此味不虚，改日携友再来。'],
  },
  banquet:{
    colors:['#a3423e','#622d2f','#e8bd80','#e4b692'], name:'听雨轩官绅',
    backdrop:'<path fill="#824544" d="M6 11h18v48H6zM68 11h18v48H68z"/><path d="M9 19h12m-12 6h12m50-6h12m-12 6h12" stroke="#d79b6e"/>',
    hat:'<path fill="#493133" d="M15 21h18v-8l12-7 13 7v8h20v5H61v6H31v-6H15z"/><path fill="#e4b572" d="m46 12 5 6-5 5-5-5z"/>',
    prop:'<path fill="#ead5a9" d="m67 82 4-22 8 2-5 24z"/><path d="m73 65 4 1m-5 4 4 1" stroke="#85564d"/>',
    lines:['按席单来，席间留些余韵。','客席正等着续菜，劳烦照应。','诸位且举盏，这一道收得妥帖。'],
  },
  troupe:{
    colors:['#a44756','#5b354f','#f0be75','#edc3a3'],
    hat:'<path fill="#533248" d="M24 30 27 17l15-8 16 4 12 16-11-2-23 2z"/>'+
      '<path d="M35 21Q22 17 19 5m34 16Q70 17 75 3M30 26q18-11 34 0" fill="none" stroke="#8bb4a7" stroke-width="3"/>'+
      '<circle cx="43" cy="18" r="3" fill="#ffce85"/><circle cx="51" cy="19" r="3" fill="#dd7784"/>',
    prop:'<path d="m58 88-9-18q15-18 32-6z" fill="#dab985" stroke="#734735"/>'+
      '<path d="m60 82 1-20m-1 20 9-21m-9 21 16-18" fill="none" stroke="#a16159"/>',
    lines:['锣鼓还没响，先润润嗓子。','台口催第三遍了，劳驾紧着上！','这一口有板有眼，正合戏班的脾胃。'],
    success:'今夜唱得响亮，全仗这一席。赏银请收下！',
  },
  forager:{
    colors:['#718362','#455647','#d7bc82','#dfb484'],
    backdrop:'<path d="m67 46 18 6-5 31-15-4z" fill="#a78049" stroke="#d9af6c"/>'+
      '<path d="m72 51-4 25m9-23-4 25m9-24-4 25m-9-23 14 5m-15 0 14 6m-15 0 14 6" fill="none" stroke="#69492e"/>',
    hat:'<path fill="#b38e55" stroke="#e6c687" d="M16 31 39 11q8-5 16 1l23 19q-31 8-62 0z"/>'+
      '<path d="M23 30q25-5 48 0M33 23l14-11 15 11" fill="none" stroke="#765536"/>',
    prop:'<path d="m72 67 1 11m-6-10q5-9 12 0z" fill="#c99e79" stroke="#74463a"/>',
    lines:['山路沾了半身露，且借贵店歇歇脚。','背篓还得趁鲜送人，烦请照看。','这味像山里头新起的一锅。'],
    success:'晨起采的鲜货，赠掌柜一份，趁鲜用。',
  },
  connoisseur:{
    colors:['#6e8e92','#3d5663','#d4c49d','#e2b790'],
    hat:'<path d="m23 31 5-14 10-3 5-8 10 2 7 9 8 13-19-3z" fill="#48616a"/>'+
      '<path d="M33 25q4-9 11-3 4-9 11-3l6 7" fill="none" stroke="#d8d1a6" stroke-width="2"/>'+
      '<path d="m48 13 4 4-5 4-4-4z" fill="#9dc7b1"/>',
    prop:'<path d="M75 65q8-7 8 2l-3 5q9 8 0 12-14 3-14-5 0-5 8-8z" fill="#bc8948" stroke="#e1c481"/>'+
      '<path d="M73 72q3 2 9 1" fill="none" stroke="#765737"/>',
    lines:['一路踏香而来，且看看此地手艺。','寻访还有下一程，这席可得抓紧。','这味来得正，我愿为它多停一程。'],
    success:'这一箸值得记进游记。题字一行，雅赏奉上。',
  },
};

export function guestPortrait(table,mini=false) {
  const role=guestRole(table);
  const art=designs[role];
  const [robe,shade,trim,skin]=art.colors;
  return '<svg class="'+(mini?'guest-mini':'guest-portrait')+'" data-role="'+role+'" viewBox="0 0 92 88" aria-hidden="true">'+
    '<path fill="#32251f" d="M5 87V48a41 41 0 0 1 82 0v39z"/>'+(!mini?(art.backdrop??''):'')+
    '<g class="guest-body"><path fill="'+robe+'" stroke="#352722" stroke-width="1.6" d="M8 88q3-24 25-31l13-4 14 4q23 7 25 31z"/>'+
    '<path fill="'+shade+'" d="M49 87 35 58l11-5 11 4 8 30z"/>'+
    '<path fill="none" stroke="'+trim+'" stroke-width="2.6" d="m31 58 15 12 17-12m-43 30 6-18m47 18-5-18"/>'+
    '<path fill="'+skin+'" stroke="#5e3b30" stroke-width="1.3" d="M36 61v-9q-9-5-9-22 1-15 19-15 17 0 18 14 0 17-8 24v8l-10 5z"/>'+
    '<path fill="'+skin+'" d="M28 35q-8-3-6 5 2 5 7 5m34-10q8-3 6 5-2 5-7 5"/>'+art.hat+
    '<path fill="none" stroke="#47332d" stroke-width="1.8" stroke-linecap="round" d="'+
      (role==='critic'?'m34 34 7 2m11 0 7-2':'m34 34 7-1m11 0 7 1')+'m-11 5-2 4 3 1"/>'+
    '<path fill="#3b2d28" d="M38 37a1.3 1.6 0 1 0 0 3.2 1.3 1.6 0 0 0 0-3.2m17 0a1.3 1.6 0 1 0 0 3.2 1.3 1.6 0 0 0 0-3.2"/>'+
    (art.beard??'')+
    '<path class="guest-mouth" d="m42 48 9 0" stroke="#5c372e" stroke-linecap="round"/>'+
    '<path class="guest-smile" d="M41 47q5 5 11 0" fill="none" stroke="#593427" stroke-linecap="round"/>'+
    (!mini?art.prop+'<path class="guest-sweat" fill="#9bd6d3" d="M65 30q7 9 3 12-7 1-3-12z"/>'+
      '<path class="guest-clasp" fill="'+skin+'" stroke="#70463a" d="M28 77 39 70q3-4 8-3l11 6-5 9-8 1-10 3z"/>'+
      '<path class="guest-leave" fill="'+shade+'" stroke="'+trim+'" d="m18 73 31 1 21-13 9 12-20 14-26-2z"/>'+
      (table.teaAtCourse!==undefined?'<g class="guest-tea"><ellipse cx="74" cy="82" rx="13" ry="3" fill="#71878b"/><path fill="#a6c8bb" d="m63 74 4 8h12l4-8z"/><ellipse cx="73" cy="74" rx="10" ry="2.6" fill="#c9dfca"/><path class="guest-tea-steam" d="M70 71q-3-3 1-7t0-6m6 13q-3-3 0-8" fill="none" stroke="#e4ead7" stroke-linecap="round"/></g>':''):'')+'</g></svg>';
}

export function tableQuote(table,jobs,elapsed) {
  const [wait,hurry,praise]=designs[guestRole(table)].lines;
  const served=jobs.filter(job=>job.stage==='served'&&job.result);
  const best=Math.max(...served.map(job=>job.result.score),0);
  const worst=Math.min(...served.map(job=>job.result.score),100);
  if (table.status==='left') return '这一席等不得了。衣袖一拂，告辞！';
  if (table.status==='paid') return (table.encounterMet&&designs[guestRole(table)].success)||
    (worst<69?'账结了，下回盼手艺再稳些。':best>=92?'好一个满堂留香。掌柜，受我一礼！':praise);
  if (table.concern&&!table.comforted) return '隔桌怎生吵起来了？劳烦掌柜过来一趟。';
  if (table.comforted&&!table.served) return '掌柜肯过来说话，且等这道菜。';
  if (table.added&&!table.served) return '隔桌那盘闻着香，也给我们添一份！';
  if (elapsed<table.menuUntil) return '这几样还拿不定主意。掌柜，今日有何好荐？';
  if (table.deadline-elapsed<=12) return hurry;
  if (served.some(job=>job.master&&job.result.score>=83)) return '这盘竟是食神亲手，难怪一揭盖满室生香！';
  if (worst<69) return '这一口有些失手，且看下一道。';
  if (best>=92) return '满盘生光！先别收，我还要尝一箸。';
  if (table.teaAtCourse!==undefined) return '青瓷盏温着手，且饮一口，慢慢等。';
  return best>=83?praise:wait;
}

export const guestMood = (table,elapsed) => table.status!=='waiting'?table.status:
  table.deadline-elapsed<=12?'impatient':table.teaAtCourse!==undefined?'tea':table.served?'tasting':'waiting';

export const methodGroup=method => ({爆:'wok',炒:'wok',熘:'wok',煨:'simmer',炖:'simmer',蒸:'steamer',烤:'roast'})[method]??'idle';
