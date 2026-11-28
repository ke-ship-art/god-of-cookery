import { GOODS, GUESTS } from './data.mjs';
import { affinity, flavor, roll, seasonalRecipe, seasonFor } from './model.mjs';

export const ENCOUNTERS={
  troupe:{name:'梨园戏班赶场',condition:'全席均分 ≥ 78 · ¥36 润喉钱',pay:36,rep:1.5,patienceCost:4},
  forager:{name:'山野采菌客',condition:'全席均分 ≥ 78 · 赠鲜料一份'},
  connoisseur:{name:'游方食隐',condition:'单菜 ≥ 86 并结席 · ¥48 雅赏',pay:48,rep:2},
};
export const STREAK_MILESTONES=[3,5,8];
export const MENU_SECONDS=4;

export function salesAppeal(recipe,table,day) {
  const guest=GUESTS[table.guest];
  const taste=affinity(flavor(recipe,{day}),table.guest);
  return taste+(seasonalRecipe(recipe,day)?9:0)-Math.max(0,recipe.price-guest.budget*.39)*.56;
}

export function neighboringTables(state,source) {
  return state.tables.filter(table=>table!==source&&table.status==='waiting'&&!table.banquet&&!table.visit&&
    (source.banquet||Math.abs(table.number-source.number)<=2));
}

export function encounterFor(state,index) {
  const key=state.day+'-encounter-'+index;
  if (state.day<2||index<1||state.tables.some(table=>table.encounter)||roll(state.seed,key)>.76) return null;
  const roster=Object.keys(ENCOUNTERS);
  return roster[Math.floor(roll(state.seed,key+'-guest')*roster.length)];
}

export function encounterGift(state) {
  const season=seasonFor(state.day).key;
  return (roll(state.seed,state.day+'-forager-gift')<.5&&Object.keys(GOODS).find(key=>GOODS[key].term===season))||'mushroom';
}

export function encounterRewardText(table) {
  if (!table.encounterMet) return '';
  if (table.encounter==='troupe') return '梨园赏银 ＋¥36';
  if (table.encounter==='connoisseur') return '食隐雅赏 ＋¥48';
  const gift=GOODS[table.encounterGift];
  return gift?'赠鲜'+gift.name+' ×1':'';
}
