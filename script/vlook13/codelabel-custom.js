import { config } from './b320config.js';
import { isKey } from '../hotkey.js';
import { CodeLabelParse } from './codelabel-parse.js';
import { removeToolbarItem } from './ui.js';
import { mv } from '../domex.js';

function render(el) {
    for (const value of config.theme.codelabel.ptype) new CodeLabelParse(value, el).render();
}
function renderAll() { render(document); }

// MV-BUG-0043 / C41: keyboard-only legacy commands, one instance per theme.
export function RenderVLook13() {
    const owner = window.theme;
    owner.destroyVlook13?.();
    for (const id of ['toolbar-theme-style-codelabel', 'toolbar-theme-style-codelabelrender']) removeToolbarItem(id);
    const body = document.body;
    const timers = new Set();
    let destroyed = false;
    const schedule = () => {
        const timer = setTimeout(() => { timers.delete(timer); if (!destroyed) renderAll(); }, 0);
        timers.add(timer);
    };
    const onKeyUp = e => {
        if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) return;
        const el = mv.GetSiyuanBlock(document.getSelection()?.focusNode?.parentElement);
        if (isKey(e, config.theme.hotkeys.codelabel.render))
            config.theme.codelabel.render.enable = !config.theme.codelabel.render.enable;
        if (config.theme.codelabel.render.enable !== false) render(el);
        if (isKey(e, config.theme.hotkeys.codelabel.render2)) schedule();
    };
    const destroy = () => {
        if (destroyed) return;
        destroyed = true;
        body.removeEventListener('keyup', onKeyUp);
        owner.eventTarget?.removeEventListener('destroy', destroy);
        timers.forEach(clearTimeout);
        timers.clear();
        if (owner.destroyVlook13 === destroy) delete owner.destroyVlook13;
    };
    body.addEventListener('keyup', onKeyUp);
    owner.eventTarget?.addEventListener('destroy', destroy, {once:true});
    owner.destroyVlook13 = destroy;
    schedule();
    return {destroy};
}
