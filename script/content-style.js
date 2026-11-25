import { getItem, setItems } from './config.js';
import { ThemeDialog } from './ThemeDialog.js';
import { createSlashMenu } from './slash-menu.js';
import { createBadgeColorVisibility } from './badge-color-visibility.js';
import { paragraphDecorations, paragraphFormats } from './paragraph-style-config.js';
import { paragraphDecorationAttribute, paragraphModeAttribute, paragraphOverrides } from './paragraph-style.js';

import { contentStyleKey, contentStyleOptions, defaultContentStyle, normalizeContentStyle, contentFontStacks } from './content-style-config.js';
export { contentStyleKey, contentStyleOptions, defaultContentStyle, normalizeContentStyle } from './content-style-config.js';

function paragraphFields() {
  const sections = Object.entries(paragraphFormats).map(([kind, {label, sample, fields}]) => {
    const decorations = Object.entries(paragraphDecorations).map(([key, title]) => `
      <label class="mv-paragraph-settings__choice">
        <input type="radio" name="paragraph-${kind}-decoration" data-paragraph-key="decoration" value="${key}">
        <span>${key.toUpperCase()} ${title}</span>
        <span class="mv-paragraph-settings__swatch" aria-hidden="true" style="--mv-paragraph-swatch-before:var(--mv-paragraph-${key}-before);--mv-paragraph-swatch-after:var(--mv-paragraph-${key}-after)">段落示例</span>
      </label>`).join('');
    const parameters = Object.entries(fields).map(([name, title]) => {
      const attributes = `data-paragraph-key="${name}" name="paragraph-${kind}-${name}" aria-label="${label}${title}"`;
      const input = name === 'opacity'
        ? `<input class="b3-text-field" type="number" min="0" max="100" step="1" placeholder="跟随主题" ${attributes}>`
        : `<input class="b3-text-field" type="text" maxlength="7" pattern="#[0-9A-Fa-f]{6}" placeholder="跟随主题 · #RRGGBB" ${attributes}>`;
      return `<label class="mv-content-settings__row"><span>${title}</span>${input}</label>`;
    }).join('');
    return `<fieldset class="mv-content-settings__compat" data-paragraph-format="${kind}"><legend>${label}</legend>
      <label class="mv-content-settings__row"><span>样式</span><select class="b3-select" name="paragraph-${kind}-mode" data-paragraph-key="mode" aria-label="${label}样式"><option value="theme">主题默认</option><option value="off">关闭</option><option value="custom">自定义</option></select></label>
      <div class="mv-paragraph-settings__sample b3-typography"><p data-mv-paragraph-demo="${kind}"><${kind}>${sample}</${kind}></p></div>
      <div class="mv-paragraph-settings__fields" hidden>
        <details class="mv-paragraph-settings__decorations">
          <summary>装饰 · <span data-paragraph-decoration-label>跟随主题</span></summary>
          <div role="radiogroup" aria-label="${label}装饰">
            <label class="mv-paragraph-settings__choice"><input type="radio" name="paragraph-${kind}-decoration" data-paragraph-key="decoration" value="">跟随主题</label>
            ${decorations}
          </div>
        </details>
        ${parameters}</div></fieldset>`;
  }).join('');
  return `<fieldset class="mv-content-settings__compat"><legend>段落样式</legend>${sections}</fieldset>`;
}

export function createContentStyle({owner = window.theme, persist = setItems} = {}) {
  owner.destroyContentStyle?.();
  const badgeColors = createBadgeColorVisibility();
  const slashMenu = createSlashMenu();
  const root = document.documentElement;
  const attribute = key => contentStyleOptions[key].attribute || `data-mv-content-${key}`;
  const attrs = [...Object.keys(contentStyleOptions).map(attribute), ...Object.keys(paragraphFormats).flatMap(kind=>[paragraphModeAttribute(kind),paragraphDecorationAttribute(kind)])];
  const paragraphStyle = document.createElement('style');
  paragraphStyle.dataset.mvParagraphSettings = '';
  document.head.append(paragraphStyle);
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
    for (const [kind, {mode, decoration}] of Object.entries(value.paragraphStyles)) {
      root.setAttribute(paragraphModeAttribute(kind), mode);
      const name = paragraphDecorationAttribute(kind);
      if (mode === 'custom' && decoration) root.setAttribute(name, decoration); else root.removeAttribute(name);
    }
    const overrides = Object.entries(paragraphOverrides(value.paragraphStyles)).map(([name, value]) => `${name}:${value};`).join('');
    const paragraphCSS = overrides ? `:root{${overrides}}` : '';
    if (paragraphStyle.textContent !== paragraphCSS) paragraphStyle.textContent = paragraphCSS;
    slashMenu.configure(value);
    restoreFonts();
    const stacks = contentFontStacks[value.font];
    if (stacks) variables.forEach((name,i) => root.style.setProperty(name,stacks[i]));
  }
  function open(returnFocus = document.activeElement) {
    if (destroyed || dialog) return;
    let draft = normalizeContentStyle(committed);
    const field = ([key,option]) => `<label class="mv-content-settings__row"><span>${option.label}</span>${option.type === 'boolean'
      ? `<input type="checkbox" role="switch" class="b3-switch" name="${key}" aria-label="${option.label}">`
      : `<select class="b3-select" name="${key}" aria-label="${option.label}">${Object.entries(option.values).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select>`}</label>`;
    const fields = Object.entries(contentStyleOptions).filter(([,option])=>!option.group && option.type!=='boolean').map(field).join('') + paragraphFields()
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
    const paragraphSections = [...form.querySelectorAll('[data-paragraph-format]')];
    const syncDisabled = () => {
      for (const section of paragraphSections) {
        const settings = draft.paragraphStyles[section.dataset.paragraphFormat];
        const parameters = section.querySelector('.mv-paragraph-settings__fields');
        parameters.hidden = settings.mode !== 'custom';
        section.querySelector('[data-paragraph-decoration-label]').textContent = settings.decoration
          ? `${settings.decoration.toUpperCase()} ${paragraphDecorations[settings.decoration]}` : '跟随主题';
      }
      for (const control of form.querySelectorAll('select,input,button')) control.disabled = busy
        || (control.name==='slashMenuColumns' && !draft.slashMenuEnabled) || !!control.closest('.mv-paragraph-settings__fields[hidden]');
    };
    const refresh = () => {
      for (const [key,option] of Object.entries(contentStyleOptions)) {
        const control = form.elements.namedItem(key);
        if (option.type==='boolean') control.checked = draft[key]; else control.value = draft[key];
      }
      for (const section of paragraphSections) {
        const settings = draft.paragraphStyles[section.dataset.paragraphFormat];
        for (const control of section.querySelectorAll('[data-paragraph-key]')) {
          const value = settings[control.dataset.paragraphKey] ?? '';
          if (control.type === 'radio') control.checked = control.value === value; else control.value = value;
        }
      }
      syncDisabled(); apply(draft);
    };
    // The existing dialog owns scrim/close. Guard those actions during a write.
    const baseDestroy = current.destroy.bind(current);
    current.destroy = (...args) => { if (!busy || destroyed) baseDestroy(...args); };
    const preview = () => {
      syncDisabled();
      apply(draft);
      status.textContent = '预览中，尚未保存';
    };
    const updateParagraph = control => {
      const kind = control.closest('[data-paragraph-format]').dataset.paragraphFormat;
      const key = control.dataset.paragraphKey;
      draft.paragraphStyles[kind][key] = key === 'opacity' ? control.valueAsNumber : control.value;
      draft = normalizeContentStyle(draft);
      preview();
    };
    form.addEventListener('input', e => {
      if (e.target.tagName === 'INPUT' && e.target.dataset.paragraphKey) updateParagraph(e.target);
    });
    form.addEventListener('change', e => {
      if (e.target.dataset.paragraphKey) {
        if (e.target.tagName === 'SELECT') updateParagraph(e.target);
        return;
      }
      const key = e.target.name;
      if (!Object.hasOwn(contentStyleOptions,key)) return;
      draft = normalizeContentStyle({...draft,[key]:contentStyleOptions[key].type==='boolean'?e.target.checked:contentStyleOptions[key].type==='integer'?Number(e.target.value):e.target.value}); preview();
    });
    form.querySelector('[data-action="reset"]').onclick = () => { draft = normalizeContentStyle(defaultContentStyle); refresh(); status.textContent='默认样式预览中，保存后生效'; };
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
    badgeColors.destroy(); slashMenu.destroy(); paragraphStyle.remove();
    for (const [name,value] of originals) { if(value===null)root.removeAttribute(name);else root.setAttribute(name,value); }
    restoreFonts(); owner.eventTarget?.removeEventListener('destroy',destroy);
    if(owner.destroyContentStyle===destroy)delete owner.destroyContentStyle;
  }
  owner.destroyContentStyle = destroy;
  owner.eventTarget?.addEventListener('destroy',destroy,{once:true});
  apply(committed);
  return {open,destroy,get value(){return normalizeContentStyle(committed);}};
}

export function mountContentStyle() {
  const controller = createContentStyle();
  window.theme.contentStyle = controller;
  return controller;
}
