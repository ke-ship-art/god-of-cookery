export const FLAVORS = ['咸','甜','酸','辣','鲜','香','镬气'];
export const COURSES = ['冷盘','热炒','大菜'];
export const GRADES = ['凡品','佳肴','绝味','传世珍馐'];
export const SOLAR_TERMS = [
  { key:'spring', name:'立春', hint:'春笋破土' },
  { key:'summer', name:'芒种', hint:'嫩蟹初肥' },
  { key:'autumn', name:'白露', hint:'蟹肥菊黄' },
  { key:'winter', name:'冬至', hint:'冬羊入汤' },
];
export const EXPANSION = { cash:1800, reputation:65, cost:1200, upkeep:26 };
export const CORONATION = { standing:16, signature:92, cash:3500, reputation:92 };
export const DUEL = {
  firstDay:6, type:'duel', title:'丰泰楼 · 踢馆生死状',
  text:'收市后双灶同题，评审盲尝定胜负。平分由丰泰楼守擂。',
  stake:200, prize:400, reputation:5, declinedPenalty:1, closedDays:2, bidDiscount:.15,
};
export const BANQUET_COURSES = { cold:'冷盘', hot:'热菜', soup:'汤品' };
export const BANQUETS = {
  salt:{ name:'盐商宴', slots:['cold','hot','hot','hot','soup'], at:66, patience:57, gap:21, cadence:10,
    fee:240, tip:250, standing:4, minSignature:83 },
  poets:{ name:'文人诗会', slots:['cold','cold','hot','soup'], at:72, patience:64, gap:24, cadence:12,
    fee:180, tip:200, standing:5, minSignature:83, seasonal:true },
  longevity:{ name:'豪门寿宴', slots:['cold','hot','hot','hot','soup','soup'], at:76, patience:58, gap:20, cadence:10,
    fee:410, tip:420, standing:7, minSignature:92 },
  royal:{ name:'钦差御宴', slots:['cold','hot','hot','hot','soup','soup'], at:80, patience:45, gap:16, cadence:9,
    fee:680, tip:700, standing:8, minSignature:92, unlockStanding:10,
    perfection:{ score:94, dish:86, heat:94, interval:13 } },
};
export const REGIONS = {
  川菜:{ unlock:1, target:[56,32,42,72,58,72,65], note:'麻辣复合、酸甜提鲜' },
  粤菜:{ unlock:1, target:[36,26,16,11,83,53,32], note:'清鲜本味、火候入微' },
  鲁菜:{ unlock:1, target:[63,24,16,16,71,76,56], note:'咸鲜醇厚、葱香提气' },
  淮扬菜:{ unlock:1, target:[36,34,16,7,78,54,21], note:'清鲜平和、讲究刀工' },
  浙菜:{ unlock:3, target:[37,54,55,12,76,55,29], note:'清鲜脆嫩、酸甜相映' },
  闽菜:{ unlock:3, target:[40,47,30,15,87,68,28], note:'鲜香入汤、甜而不腻' },
  湘菜:{ unlock:5, target:[63,15,48,91,54,76,71], note:'鲜辣酸香、油重色浓' },
  徽菜:{ unlock:5, target:[62,27,14,13,84,82,28], note:'重色重火、山珍浓香' },
};
export const GUESTS = {
  gourmet:{ name:'挑剔老饕', target:[53,31,24,36,89,74,79], weights:[1,1,1,1,3,2,3], patience:48, budget:168 },
  office:{ name:'年轻白领', target:[46,54,59,71,54,67,54], weights:[1,2,2,3,1,1,1], patience:42, budget:112 },
  wellness:{ name:'养生客', target:[29,27,15,6,82,48,22], weights:[2,1,1,3,3,1,1], patience:58, budget:134 },
};
export const GOODS = {
  fish:{ name:'东星斑', type:'水产头档', vendor:'陈记鱼栏', price:24, shelf:1.4, lot:5, image:'fish', profile:[28,16,8,0,95,48,6], note:'活水冰鲜 · 易耗' },
  mushroom:{ name:'野生松茸', type:'山货珍品', vendor:'周家山行', price:17, shelf:1.7, lot:6, image:'mushroom', profile:[13,25,8,0,87,84,3], note:'晨采山货 · 芳香' },
  chicken:{ name:'走地鸡', type:'农家鲜禽', vendor:'柳嫂禽铺', price:12, shelf:2.3, lot:10, image:'chicken', profile:[24,22,6,0,62,52,5], note:'当天现宰 · 百搭' },
  greens:{ name:'四时菜蔬', type:'鲜蔬豆品', vendor:'河埠菜农', price:6, shelf:2, lot:12, image:'greens', profile:[10,36,13,0,37,30,0], note:'带露鲜蔬 · 清甜' },
  pork:{ name:'五花肉', type:'肉案', vendor:'赵记肉铺', price:10, shelf:2.4, lot:10, image:'chicken', profile:[25,22,6,0,64,68,11], note:'肥瘦相间' },
  tofu:{ name:'老豆腐', type:'豆坊', vendor:'石磨豆坊', price:5, shelf:2, lot:10, image:'greens', profile:[9,25,3,0,47,32,0], note:'卤水点制' },
  bamboo:{ name:'春笋', term:'spring', type:'春山野蔬', vendor:'周家山行', price:8, shelf:2.4, lot:10, profile:[11,37,10,0,72,53,1] },
  yellowcrab:{ name:'六月黄', term:'summer', type:'江河鲜货', vendor:'陈记鱼栏', price:16, shelf:1.4, lot:8, profile:[32,44,7,0,94,64,4] },
  autumncrab:{ name:'秋蟹', term:'autumn', type:'江河鲜货', vendor:'陈记鱼栏', price:22, shelf:1.5, lot:8, profile:[39,37,7,0,98,71,5] },
  lamb:{ name:'冬羊', term:'winter', type:'冬令肉案', vendor:'赵记肉铺', price:17, shelf:2.5, lot:9, profile:[23,23,5,0,77,86,6] },
};
export const SEASONINGS = {
  soy:{ name:'葱香酱油', profile:[83,24,10,0,62,77,19], cost:2 },
  chili:{ name:'豆瓣花椒', profile:[53,26,37,97,44,87,45], cost:3 },
  vinegar:{ name:'镇江香醋', profile:[16,62,93,6,32,53,11], cost:2 },
  ginger:{ name:'姜葱米酒', profile:[33,28,9,5,72,58,12], cost:2 },
  broth:{ name:'金华高汤', profile:[54,19,6,1,97,69,8], cost:4 },
  pepper:{ name:'鲜椒酸汁', profile:[42,16,73,100,43,75,46], cost:3 },
};
export const METHODS = {
  爆:{ ideal:5,min:4,max:6,heat:3,wok:95,aroma:88, chops:3, wokFire:true },
  炒:{ ideal:7,min:5.8,max:8.4,heat:3,wok:77,aroma:71,chops:2, wokFire:true },
  煨:{ ideal:20,min:17,max:24,heat:1,wok:12,aroma:80,chops:2, water:true },
  炖:{ ideal:17,min:15,max:21,heat:1,wok:12,aroma:68,chops:2, water:true },
  熘:{ ideal:9,min:7.4,max:11,heat:2,wok:60,aroma:66,chops:3, wokFire:true },
  蒸:{ ideal:11,min:9.5,max:13,heat:2,wok:11,aroma:52,chops:2, water:true },
  烤:{ ideal:13,min:11,max:16,heat:2,wok:42,aroma:93,chops:2 },
};
export const RECIPES = [
  { id:'kung',name:'宫保鸡丁',region:'川菜',main:'chicken',side:'greens',season:'chili',method:'爆',course:1,salt:5,sweet:5,acid:7,oil:7,price:39,image:'kung',enabled:true },
  { id:'grouper',name:'清蒸东星斑',region:'粤菜',main:'fish',side:'greens',season:'ginger',method:'蒸',course:2,salt:3,sweet:3,acid:1,oil:2,price:68,image:'grouper',enabled:true },
  { id:'smoked',name:'葱香熏鸡',region:'鲁菜',main:'chicken',side:'greens',season:'soy',method:'烤',course:0,salt:7,sweet:4,acid:2,oil:5,price:34,image:'smoked',enabled:true },
  { id:'lion',name:'清炖狮子头',region:'淮扬菜',main:'pork',side:'tofu',season:'broth',method:'煨',course:2,salt:2,sweet:5,acid:2,oil:2,price:52,image:'lion',enabled:true },
  { id:'westlake',name:'西湖醋鱼',region:'浙菜',main:'fish',side:'greens',season:'vinegar',method:'熘',course:2,salt:3,sweet:8,acid:8,oil:3,price:69,image:'grouper' },
  { id:'soup',name:'松茸金汤',region:'闽菜',main:'mushroom',side:'chicken',season:'broth',method:'炖',course:2,salt:3,sweet:5,acid:3,oil:3,price:65,image:'lion' },
  { id:'hunan',name:'鲜椒爆鸡',region:'湘菜',main:'chicken',side:'greens',season:'pepper',method:'爆',course:1,salt:6,sweet:2,acid:6,oil:7,price:45,image:'kung' },
  { id:'hui',name:'山珍煨肉',region:'徽菜',main:'pork',side:'mushroom',season:'broth',method:'煨',course:2,salt:6,sweet:4,acid:2,oil:6,price:68,image:'smoked' },
  { id:'springbamboo',name:'香醋拌春笋',region:'粤菜',main:'bamboo',side:'greens',season:'vinegar',method:'蒸',course:0,salt:4,sweet:3,acid:1,oil:2,price:35,image:'lion' },
  { id:'summercrab',name:'鲜炒六月黄',region:'浙菜',main:'yellowcrab',side:'greens',season:'ginger',method:'炒',course:1,salt:3,sweet:5,acid:4,oil:5,price:56,image:'grouper' },
  { id:'autumncrab',name:'香醋蒸秋蟹',region:'粤菜',main:'autumncrab',side:'tofu',season:'ginger',method:'蒸',course:2,salt:2,sweet:3,acid:3,oil:2,price:67,image:'grouper' },
  { id:'winterlamb',name:'白汤煨冬羊',region:'鲁菜',main:'lamb',side:'tofu',season:'broth',method:'煨',course:2,salt:5,sweet:3,acid:1,oil:4,price:62,image:'lion' },
];
export const STAFF = {
  chen:{ name:'陈一刀', title:'老名厨', hire:60, salary:21, prep:5.2, cut:96, pass:6, note:'刀工出众，案板约 5 秒；装盘稳妥但慢。' },
  lin:{ name:'林小满', title:'年轻学徒', hire:36, salary:12, prep:2.5, cut:81, pass:3, note:'手快，案板约 2.5 秒；忙中偶有刀工或摆盘失误。' },
  zhou:{ name:'周二灶', title:'掌灶二厨', hire:91, salary:27, prep:3.4, cut:91, pass:4, auto:true, note:'可接手一口炉，自动按技法控火并起锅。' },
};
export const STAFF_ROLES = { off:'休班', prep:'案板', pass:'传菜台', stove:'二灶', 'stove-one':'一灶', 'stove-three':'三灶' };
export const PACES = {
  quiet:{ label:'稳席', waves:[53,112], banquet:false, note:'最多 3 桌，留足周转时间' },
  normal:{ label:'常席', waves:[45,90,132], banquet:false, note:'最多 4 桌，两道菜为主' },
  banquet:{ label:'满堂', waves:[22,55,86,116,142], banquet:true, note:'最多 6 桌，部分点三道菜' },
};
export const RIVALS = [
  { type:'quota', title:'丰泰楼 · 抢占头档', text:'丰泰楼包下鱼栏大半条船。鲜鱼配额减少，竞争出价上涨。', actions:[['contract','签熟客配额',48,'恢复鱼栏配额与正常竞争价。'],['switch','改走山货',12,'松茸加量，鲜鱼维持紧缺。']] },
  { type:'poach', title:'丰泰楼 · 挖角', text:'丰泰楼向你的班底递来一份挖角契约。若未应对，资历最高的伙计会离开。', actions:[['retain','发留任花红',58,'留下整支班底。'],['train','师徒分红',34,'留住班底，今日备料更快。']] },
  { type:'critic', title:'丰泰楼 · 职业挑刺', text:'酒楼接到一席来者不善的预订。他们对次序和等待格外苛刻。', actions:[['audit','请街坊公证',36,'减少挑刺客退席的声望损失。'],['reserve','安置慢席',20,'挑刺客耐心延长 24 秒。']] },
];
