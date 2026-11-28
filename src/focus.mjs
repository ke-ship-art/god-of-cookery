export function controlKey(node) {
  if (!node?.dataset?.action) return null;
  return ['action','key','move','heat','role','station','panel','direction'].map(key=>node.dataset[key]??'').join('|');
}

export function restoreControlFocus(active, key, scope) {
  if (!key) return;
  const controls=[...scope.querySelectorAll('button[data-action]:not(:disabled)')];
  const exact=controls.find(control=>controlKey(control)===key);
  const match=exact??(active.dataset.action==='page'
    ? controls.find(control=>control.dataset.action==='page'&&control.dataset.key===active.dataset.key)
    : null);
  if (match instanceof HTMLElement) match.focus({preventScroll:true});
}
