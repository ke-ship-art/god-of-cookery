import test from 'node:test';
import assert from 'node:assert/strict';
import { controlKey, restoreControlFocus } from '../src/focus.mjs';

class Button {
  constructor(action,key,direction) {
    this.dataset={action,key,direction};
    this.focused=null;
  }
  focus(options) { this.focused=options; }
}

test('重绘后恢复可用同款按钮，消失的普通按钮不抛错，翻页可落到同栏另一方向',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'HTMLElement');
  Object.defineProperty(globalThis,'HTMLElement',{value:Button,configurable:true});
  t.after(()=>{
    if (original) Object.defineProperty(globalThis,'HTMLElement',original);
    else delete globalThis.HTMLElement;
  });
  const scope=controls=>({querySelectorAll(selector){
    assert.equal(selector,'button[data-action]:not(:disabled)');
    return controls;
  }});
  const next=new Button('next','');
  const recreated=new Button('next','');
  restoreControlFocus(next,controlKey(next),scope([recreated]));
  assert.deepEqual(recreated.focused,{preventScroll:true});
  assert.doesNotThrow(()=>restoreControlFocus(next,controlKey(next),scope([])));
  const before=new Button('page','banquets','forward');
  const after=new Button('page','banquets','back');
  restoreControlFocus(before,controlKey(before),scope([after]));
  assert.deepEqual(after.focused,{preventScroll:true});
  assert.doesNotThrow(()=>restoreControlFocus(next,controlKey(next),scope([{dataset:next.dataset}])));
  assert.equal(controlKey(null),null);
});
