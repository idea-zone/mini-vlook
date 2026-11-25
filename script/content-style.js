import { getItem, setItems } from './config.js';
import { ThemeDialog } from './ThemeDialog.js';
import { createSlashMenu } from './slash-menu.js';
import { createBadgeColorVisibility } from './badge-color-visibility.js';

import { contentStyleKey, contentStyleOptions, defaultContentStyle, normalizeContentStyle, contentFontStacks } from './content-style-config.js';
export { contentStyleKey, contentStyleOptions, defaultContentStyle, normalizeContentStyle } from './content-style-config.js';

export function createContentStyle({owner = window.theme, persist = setItems} = {}) {
  owner.destroyContentStyle?.();
  const badgeColors = createBadgeColorVisibility();
  const slashMenu = createSlashMenu();
  const root = document.documentElement;
  const attribute = key => contentStyleOptions[key].attribute || `data-mv-content-${key}`;
  const attrs = Object.keys(contentStyleOptions).map(attribute);
  const variables = ['--mv-content-body-font','--vlook-content-heading-font','--mv-content-bold-font'];
  const originals = attrs.map(name => [name,root.getAttribute(name)]);
  const originalVars = variables.map(name => [name,root.style.getPropertyValue(name),root.style.getPropertyPriority(name)]);
  let committed = normalizeContentStyle(getItem(contentStyleKey)), dialog, busy = false, destroyed = false;
  function restoreFonts() {
    for (const [name,value,priority] of originalVars) {
      if (value) root.style.setProperty(name,value,priority); else root.style.removeProperty(name);
    }
  }
  function apply(value) {
    if (destroyed) return;
    value = normalizeContentStyle(value);
    for (const key of Object.keys(contentStyleOptions)) root.setAttribute(attribute(key),String(value[key]));
    slashMenu.configure(value);
    restoreFonts();
    const stacks = contentFontStacks[value.font];
    if (stacks) variables.forEach((name,i) => root.style.setProperty(name,stacks[i]));
  }
  function open(returnFocus = document.activeElement) {
    if (destroyed || dialog) return;
    let draft = {...committed};
    const field = ([key,option]) => `<label class="mv-content-settings__row"><span>${option.label}</span>${option.type === 'boolean'
      ? `<input type="checkbox" role="switch" class="b3-switch" name="${key}" aria-label="${option.label}">`
      : `<select class="b3-select" name="${key}" aria-label="${option.label}">${Object.entries(option.values).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select>`}</label>`;
    const fields = Object.entries(contentStyleOptions).filter(([,option])=>!option.group && option.type!=='boolean').map(field).join('')
      + `<fieldset class="mv-content-settings__compat"><legend>斜杠菜单</legend>${Object.entries(contentStyleOptions).filter(([,option])=>option.group==='slash').map(field).join('')}<p>窗口较窄时自动减少实际列数，变宽后恢复。</p></fieldset>`
      + `<fieldset class="mv-content-settings__compat"><legend>兼容性选项</legend>${Object.entries(contentStyleOptions).filter(([,option])=>!option.group && option.type==='boolean').map(field).join('')}</fieldset>`;
    dialog = new ThemeDialog({title:'内容样式设置',width:'560px',containerClassName:'mv-content-settings',content:`<form><p>更改会即时预览，保存后应用于所有文档。字体使用本机资源，缺少时使用系统字体。</p>${fields}<p role="status" class="mv-content-settings__status" aria-live="polite"></p><div class="mv-content-settings__actions"><button type="button" class="b3-button b3-button--outline" data-action="reset">恢复默认</button><span class="fn__flex-1"></span><button type="button" class="b3-button b3-button--outline" data-action="cancel">取消</button><button type="submit" class="b3-button">保存</button></div></form>`,destroyCallback:()=>{
      dialog = undefined;
      apply(committed);
      if (!destroyed && returnFocus?.isConnected) returnFocus.focus();
    }});
    const current = dialog;
    const container = current.element.querySelector('.mv-content-settings');
    container.setAttribute('role','dialog'); container.setAttribute('aria-modal','true'); container.setAttribute('aria-label','内容样式设置');
    const form = current.element.querySelector('form');
    const status = form.querySelector('[role="status"]');
    const syncDisabled = () => {
      for (const control of form.querySelectorAll('select,input,button')) control.disabled = busy || (control.name==='slashMenuColumns' && !draft.slashMenuEnabled);
    };
    const refresh = () => {
      for (const [key,option] of Object.entries(contentStyleOptions)) {
        const control = form.elements.namedItem(key);
        if (option.type==='boolean') control.checked = draft[key]; else control.value = draft[key];
      }
      syncDisabled(); apply(draft);
    };
    // The existing dialog owns scrim/close. Guard those actions during a write.
    const baseDestroy = current.destroy.bind(current);
    current.destroy = (...args) => { if (!busy || destroyed) baseDestroy(...args); };
    form.addEventListener('change', e => {
      const key = e.target.name;
      if (!Object.hasOwn(contentStyleOptions,key)) return;
      draft = normalizeContentStyle({...draft,[key]:contentStyleOptions[key].type==='boolean'?e.target.checked:contentStyleOptions[key].type==='integer'?Number(e.target.value):e.target.value}); syncDisabled(); apply(draft); status.textContent = '预览中，尚未保存';
    });
    form.querySelector('[data-action="reset"]').onclick = () => { draft = {...defaultContentStyle}; refresh(); status.textContent='默认样式预览中，保存后生效'; };
    form.querySelector('[data-action="cancel"]').onclick = () => current.destroy();
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (busy || destroyed) return;
      busy = true; current.disableClose = true;
      for (const field of form.querySelectorAll('select,input,button')) field.disabled = true;
      status.textContent = '正在保存…';
      const previous = owner.config[contentStyleKey];
      const hadKey = Object.hasOwn(owner.config,contentStyleKey);
      try {
        await persist({[contentStyleKey]:{...draft}});
        if (destroyed) return;
        committed = {...draft}; busy = false; current.destroy();
      } catch {
        if (hadKey) owner.config[contentStyleKey] = previous; else delete owner.config[contentStyleKey];
        if (!destroyed) status.textContent = '保存失败，请重试。预览尚未保存。';
      } finally {
        busy = false; current.disableClose = false;
        syncDisabled();
      }
    });
    current.element.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); current.destroy(); }
      if (e.key === 'Tab') {
        const controls = [...form.querySelectorAll('select,input,button')].filter(e=>!e.disabled);
        const first=controls[0], last=controls.at(-1);
        if (e.shiftKey && document.activeElement===first) {e.preventDefault();last?.focus();}
        else if (!e.shiftKey && document.activeElement===last) {e.preventDefault();first?.focus();}
      }
    });
    refresh(); form.querySelector('select').focus();
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true; dialog?.destroy();
    badgeColors.destroy(); slashMenu.destroy();
    for (const [name,value] of originals) { if(value===null)root.removeAttribute(name);else root.setAttribute(name,value); }
    restoreFonts(); owner.eventTarget?.removeEventListener('destroy',destroy);
    if(owner.destroyContentStyle===destroy)delete owner.destroyContentStyle;
  }
  owner.destroyContentStyle = destroy;
  owner.eventTarget?.addEventListener('destroy',destroy,{once:true});
  apply(committed);
  return {open,destroy,get value(){return {...committed};}};
}

export function mountContentStyle() {
  const controller = createContentStyle();
  window.theme.contentStyle = controller;
  return controller;
}
