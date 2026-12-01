import { config } from './b320config.js';
import { isKey } from '../hotkey.js';
import { CodeLabelParse } from './codelabel-parse.js';
import { removeToolbarItem } from './ui.js';
import { mv } from '../domex.js';
import { codePhoneticSource } from './phonetic-source.js';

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
    const pendingBlocks = new Set();
    let blockFrame;
    let fullTimer;
    let destroyed = false;
    const phoneticType = config.theme.codelabel.ptype.find(item => item.typeid === 'pg');
    const sourceSelector = 'span[data-type="code"]:not(.vk-pg)';
    const phonetics = new MutationObserver(records => {
        if (config.theme.codelabel.render.enable === false) return;
        const blocks = new Set();
        const collect = node => {
            if (!node.matches(sourceSelector) || !node.closest('.protyle-wysiwyg') || node.closest('.av')) return;
            const block = node.closest('[data-node-id]');
            if (block && codePhoneticSource(node)) blocks.add(block);
        };
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (!node.isConnected) continue;
                if (node.nodeType === Node.ELEMENT_NODE) {
                    collect(node);
                    node.querySelectorAll(sourceSelector).forEach(collect);
                } else if (node.nodeType === Node.TEXT_NODE) {
                    collect(record.target);
                }
            }
        }
        for (const block of blocks) new CodeLabelParse(phoneticType, block).render();
    });
    // SiYuan can replace an edited block with its saved source after a color write.
    if (phoneticType) phonetics.observe(body, {childList:true, subtree:true});
    const scheduleBlock = block => {
        if (destroyed || !block?.isConnected) return;
        pendingBlocks.add(block);
        if (blockFrame !== undefined) return;
        blockFrame = requestAnimationFrame(() => {
            blockFrame = undefined;
            if (destroyed || config.theme.codelabel.render.enable === false) {
                pendingBlocks.clear();
                return;
            }
            const blocks = [...pendingBlocks];
            pendingBlocks.clear();
            for (const pending of blocks) if (pending.isConnected) render(pending);
        });
    };
    const schedule = () => {
        if (destroyed || fullTimer !== undefined) return;
        fullTimer = setTimeout(() => {
            timers.delete(fullTimer);
            fullTimer = undefined;
            if (!destroyed) renderAll();
        }, 0);
        timers.add(fullTimer);
    };
    const onKeyUp = e => {
        if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) return;
        const el = mv.GetSiyuanBlock(document.getSelection()?.focusNode?.parentElement);
        if (isKey(e, config.theme.hotkeys.codelabel.render))
            config.theme.codelabel.render.enable = !config.theme.codelabel.render.enable;
        if (config.theme.codelabel.render.enable !== false) scheduleBlock(el);
        if (isKey(e, config.theme.hotkeys.codelabel.render2)) schedule();
    };
    const destroy = () => {
        if (destroyed) return;
        destroyed = true;
        phonetics.disconnect();
        body.removeEventListener('keyup', onKeyUp);
        if (blockFrame !== undefined) cancelAnimationFrame(blockFrame);
        blockFrame = undefined;
        pendingBlocks.clear();
        if (fullTimer !== undefined) clearTimeout(fullTimer);
        fullTimer = undefined;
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
