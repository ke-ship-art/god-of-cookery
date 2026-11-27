import { FLAVORS, GUESTS } from './data.mjs';
import { cleanRecipe } from './model.mjs';

export const CODEX_KEY='god-of-cookery.codex';
const empty=()=>({version:1,recipes:[],milestones:{local:false,crowned:false}});
const recipeFields=['name','region','main','side','season','method','course','salt','sweet','acid','oil'];

function validateRecipe(source) {
  const sig=source?.signature;
  if (!Number.isSafeInteger(sig?.day)||sig.day<1||!Number.isInteger(sig.score)||sig.score<83||sig.score>100
    ||!Object.hasOwn(GUESTS,sig.guest)||!Array.isArray(sig.profile)||sig.profile.length!==FLAVORS.length
    ||!sig.profile.every(value=>Number.isFinite(value)&&value>=0&&value<=100)) return null;
  const recipe=cleanRecipe(source,Math.max(5,sig.day),'custom-codex');
  if (!recipe) return null;
  return {...recipe,signature:{day:sig.day,score:sig.score,guest:sig.guest,profile:[...sig.profile]}};
}

function merge(...collections) {
  const result=empty(), recipes=new Map();
  for (const book of collections) {
    for (const source of Array.isArray(book?.recipes)?book.recipes:[]) {
      const recipe=validateRecipe(source);
      if (!recipe) continue;
      const key=JSON.stringify(recipeFields.map(field=>recipe[field]));
      if (!recipes.has(key)||recipe.signature.score>recipes.get(key).signature.score) recipes.set(key,recipe);
    }
    result.milestones.local ||= book?.milestones?.local===true;
    result.milestones.crowned ||= book?.milestones?.crowned===true;
  }
  result.recipes=[...recipes.values()];
  return result;
}

export function loadCodex(storage) {
  try {
    const raw=storage.getItem(CODEX_KEY);
    let data;
    try { data=raw?JSON.parse(raw):null; } catch { data=null; }
    if (data?.version>1) return {book:empty(),blocked:true};
    return {book:data?.version===1?merge(data):empty(),blocked:false};
  } catch {
    return {book:empty(),blocked:true};
  }
}

export function collectCodex(storage,state,previous) {
  const stored=loadCodex(storage);
  const current={
    recipes:state.recipes.filter(recipe=>recipe.signature),
    milestones:{local:state.won,crowned:!!state.crownedDay},
  };
  const book=merge(stored.book,previous,current);
  if (stored.blocked) return {book,blocked:true};
  try {
    const serialized=JSON.stringify(book);
    if (serialized!==JSON.stringify(stored.book)) storage.setItem(CODEX_KEY,serialized);
    return {book,blocked:false};
  } catch {
    return {book,blocked:true};
  }
}
