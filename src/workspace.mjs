export function workspaceFor(phase, restored=false) {
  return {
    view:phase==='service'?'kitchen':phase==='night'?'ledger':phase==='duel'?'duel':'market',
    hold:restored&&['service','duel'].includes(phase)?'restored':null,
  };
}

export function navigateWorkspace(ui,view) {
  return {view,hold:ui.hold};
}

export function servicePause(phase,ui) {
  if (phase!=='service') return null;
  return ui.hold??(ui.view==='kitchen'?null:'away');
}
