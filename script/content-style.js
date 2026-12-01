import { getItem, setItems } from './config.js';
import { ThemeDialog } from './ThemeDialog.js';
import { createSlashMenu } from './slash-menu.js';
import { createBadgeColorVisibility } from './badge-color-visibility.js';
import { createColorCodeTags } from './color-code-tags.js';
import { createOrderedListStyle } from './ordered-list-style.js';
import { createVlookLinkCardLayout } from './link-card-layout.js';
import { createGutterHover } from './gutter-hover.js';
import { paragraphDecorations, paragraphFormats } from './paragraph-style-config.js';
import { paragraphDecorationAttribute, paragraphModeAttribute, paragraphOverrides } from './paragraph-style.js';

import { contentStyleKey, contentStyleOptions, defaultContentStyle, normalizeContentStyle, contentFontStacks } from './content-style-config.js';
export { contentStyleKey, contentStyleOptions, defaultContentStyle, normalizeContentStyle } from './content-style-config.js';

const alertSample = '<div class="callout" data-subtype="IMPORTANT"><div class="callout-info"><span class="mv-alert-settings__icon" aria-hidden="true"></span><span class="callout-title">重要</span></div><div class="callout-content">先核对关键内容，再继续操作。</div></div>';
const quoteSample = '<blockquote aria-label="引述块示例"><p><strong>小标题</strong></p><p>正文内容</p></blockquote>';
const keycapSample = '<p aria-hidden="true"><kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Enter</kbd></p>';
const counterSample = '<p aria-hidden="true"><span data-type="em count">+[3]</span><span data-type="em code count">待处理</span></p>';
const linkButtonSample = `<p aria-hidden="true">
  <span data-type="a kbd">标准按钮</span> <span data-type="em a kbd">◇ 次要按钮</span> <span data-type="strong a kbd">超级按钮</span>
</p>`;
const tabsSample = `<div class="tabs" aria-hidden="true"><div class="tabs-header"><div class="tabs-list">
  <span class="tabs-tab" aria-selected="true">当前页签</span>
  <span class="tabs-tab" aria-selected="false" data-mv-tab-demo-hover>鼠标悬停时</span>
  <span class="tabs-tab" aria-selected="false">其他页签</span>
</div></div></div>`;
const tableSample = `<table aria-label="表格样式示例">
    <thead><tr><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th><th scope="col">D</th></tr></thead>
    <tbody>${[1,2,3].map(row=>`<tr><td>${row}</td><td>${row}</td><td>${row}</td><td>${row}</td></tr>`).join('')}</tbody>
  </table>`;
const listTableSample = `<div class="list" data-type="NodeList" custom-f="bg" aria-label="列表转表格样式示例">
  ${[['阶段','状态'],['准备','待处理'],['复核','已完成']].map(([label,status])=>`
    <div class="li" data-type="NodeListItem">
      <div class="p" data-type="NodeParagraph">${label}</div>
      <div class="list" data-type="NodeList"><div class="li" data-type="NodeListItem">
        <div class="p" data-type="NodeParagraph">${status}</div>
      </div></div>
    </div>`).join('')}
</div>`;

function exampleChoices(key, sample, description = '') {
  const {label, values} = contentStyleOptions[key];
  const choices = Object.entries(values).map(([value, title]) => `
    <label class="mv-content-settings__example-choice">
      <input type="radio" name="${key}" value="${value}">
      <span>${title}</span>${sample(value)}
    </label>`).join('');
  return `<fieldset class="mv-content-settings__compat"><legend>${label}</legend>
    ${description ? `<p class="mv-content-settings__example-description">${description}</p>` : ''}
    <div class="mv-content-settings__example-choices">${choices}</div></fieldset>`;
}

function tagFields() {
  return exampleChoices('singleTagStyle', value => `
    <span aria-hidden="true" class="mv-tag-settings__sample" data-mv-single-tag-demo="${value}"><span data-type="em code">标签</span></span>`)
    + exampleChoices('multiTagStyle', value => `
    <span aria-hidden="true" class="mv-tag-settings__sample" data-mv-multi-tag-demo="${value}"><span class="mv-tag-settings__head">标题</span><span data-type="em code">标签内容</span></span>`);
}

const orderedListSample = value => `<span aria-hidden="true" data-mv-order-demo="${value}">
  <span data-mv-order-number="1">有序列表项</span><span data-mv-order-number="2">有序列表项</span></span>`;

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
  return sections;
}

function enableDialogDrag(container) {
  const header = container.querySelector('.b3-dialog__header');
  let drag;
  const move = (left, top) => {
    const {width, height} = container.getBoundingClientRect();
    container.dataset.mvMoved = '';
    container.style.left = `${Math.max(12, Math.min(left, window.innerWidth - width - 12))}px`;
    container.style.top = `${Math.max(12, Math.min(top, window.innerHeight - height - 12))}px`;
  };
  const clampPosition = () => {
    if (container.hasAttribute('data-mv-moved')) {
      move(parseFloat(container.style.left), parseFloat(container.style.top));
    }
  };
  header.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const {left, top} = container.getBoundingClientRect();
    drag = {id: event.pointerId, x: event.clientX - left, y: event.clientY - top};
    header.setPointerCapture(event.pointerId);
    header.dataset.dragging = '';
    event.preventDefault();
  });
  header.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) move(event.clientX - drag.x, event.clientY - drag.y);
  });
  header.addEventListener('lostpointercapture', () => {
    drag = undefined;
    delete header.dataset.dragging;
  });
  window.addEventListener('resize', clampPosition);
  return () => window.removeEventListener('resize', clampPosition);
}

export function createContentStyle({owner = window.theme, persist = setItems} = {}) {
  owner.destroyContentStyle?.();
  const badgeColors = createBadgeColorVisibility();
  const colorCodeTags = createColorCodeTags();
  const linkCards = createVlookLinkCardLayout();
  const gutterHover = createGutterHover();
  const orderedLists = createOrderedListStyle();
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
    orderedLists.configure(value.orderedListStyle);
    restoreFonts();
    const stacks = contentFontStacks[value.font];
    if (stacks) variables.forEach((name,i) => root.style.setProperty(name,stacks[i]));
  }
  function open(returnFocus = document.activeElement) {
    if (destroyed || dialog) return;
    let draft = normalizeContentStyle(committed);
    const field = key => {
      const option = contentStyleOptions[key];
      return `<label class="mv-content-settings__row"><span>${option.label}</span>${option.type === 'boolean'
      ? `<input type="checkbox" role="switch" class="b3-switch" name="${key}" aria-label="${option.label}">`
      : `<select class="b3-select" name="${key}" aria-label="${option.label}">${Object.entries(option.values).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select>`}</label>`;
    };
    const groupFields = group => Object.keys(contentStyleOptions).filter(key => contentStyleOptions[key].group === group).map(field).join('');
    const sampleFields = (group, title, sample, sampleClass) =>
      `<fieldset class="mv-content-settings__compat"><legend>${title}</legend>
      ${groupFields(group)}
      <div class="${sampleClass} b3-typography">${sample}</div></fieldset>`;
    const pages = [
      ['basic', '基础设置', `<fieldset class="mv-content-settings__compat"><legend>正文外观</legend>
        ${['font','spacing','radius','paper'].map(field).join('')}
        <p class="mv-content-settings__hint">字体使用本机资源，缺少时使用系统字体。</p></fieldset>`
        + `<fieldset class="mv-content-settings__compat"><legend>斜杠菜单</legend>${groupFields('slash')}<p>窗口较窄时自动减少实际列数，变宽后恢复。</p></fieldset>`],
      ['blocks', '块级样式', sampleFields('table','表格设置',tableSample,'mv-table-settings__sample')
        + sampleFields('list-table','列表转表格',listTableSample,'mv-list-table-settings__sample')
        + exampleChoices('orderedListStyle', orderedListSample, '应用于有序列表的第一级。')
        + sampleFields('alerts','GitHub Style Alert',alertSample,'mv-alert-settings__sample')
        + sampleFields('quotes','引述块',quoteSample,'mv-quote-settings__sample')
        + sampleFields('tabs','页签组',tabsSample,'mv-tabs-settings__sample')],
      ['inline', '行内组件', field('badgeColorVisibility') + tagFields()
        + sampleFields('keyboard','键帽',keycapSample,'mv-keycap-settings__sample')
        + sampleFields('counter','计数任务',counterSample,'mv-counter-settings__sample')
        + sampleFields('link-buttons','按钮链接',linkButtonSample,'mv-link-button-settings__sample')
        + `<fieldset class="mv-content-settings__compat"><legend>块引用</legend>${field('blockRefStyle')}${field('blockRefBrackets')}</fieldset>`],
      ['paragraphs', '段落样式', paragraphFields()],
    ];
    const tabList = pages.map(([id, label]) =>
      `<button type="button" role="tab" id="mv-content-tab-${id}" aria-controls="mv-content-panel-${id}">${label}</button>`).join('');
    const panels = pages.map(([id, , content]) =>
      `<section role="tabpanel" class="mv-content-settings__panel" id="mv-content-panel-${id}" aria-labelledby="mv-content-tab-${id}" hidden>${content}</section>`).join('');
    let stopMoving;
    dialog = new ThemeDialog({title:'内容样式设置',width:'560px',height:'640px',containerClassName:'mv-content-settings',content:`<form novalidate>
      <div role="tablist" class="mv-content-settings__tabs" aria-label="内容样式分类">${tabList}</div>
      ${panels}
      <div class="mv-content-settings__footer">
        <p role="status" class="mv-content-settings__status" aria-live="polite">更改即时预览，保存后应用于所有文档。</p>
        <div class="mv-content-settings__actions"><button type="button" class="b3-button b3-button--outline" data-action="reset">恢复默认</button><span class="fn__flex-1"></span><button type="button" class="b3-button b3-button--outline" data-action="cancel">取消</button><button type="submit" class="b3-button">保存</button></div>
      </div></form>`,destroyCallback:()=>{
      stopMoving?.();
      dialog = undefined;
      apply(committed);
      if (!destroyed && returnFocus?.isConnected) returnFocus.focus();
    }});
    const current = dialog;
    const container = current.element.querySelector('.mv-content-settings');
    container.setAttribute('role','dialog'); container.setAttribute('aria-modal','true'); container.setAttribute('aria-label','内容样式设置');
    container.tabIndex = -1;
    stopMoving = enableDialogDrag(container);
    const form = current.element.querySelector('form');
    const status = form.querySelector('[role="status"]');
    const save = form.querySelector('[type="submit"]');
    const tabs = [...form.querySelectorAll('[role="tab"]')];
    const tabPanels = [...form.querySelectorAll('[role="tabpanel"]')];
    const activateTab = index => {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        tabPanels[i].hidden = i !== index;
      });
      tabs[index].focus();
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateTab(index));
      tab.addEventListener('keydown', event => {
        const next = {ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1};
        if (!Object.hasOwn(next, event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        activateTab(next[event.key]);
      });
    });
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
      const invalid = form.querySelector('input:invalid');
      if (invalid) {
        const panel = invalid.closest('[role="tabpanel"]');
        if (panel.hidden) activateTab(tabPanels.indexOf(panel));
        invalid.reportValidity();
        return;
      }
      busy = true; current.disableClose = true;
      syncDisabled();
      container.focus();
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
        if (document.activeElement === container) save.focus();
      }
    });
    current.element.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); current.destroy(); }
      if (e.key === 'Tab') {
        if (busy) { e.preventDefault(); return; }
        const controls = [...form.querySelectorAll('select,input,button,summary')].filter(control =>
          !control.disabled && control.tabIndex >= 0 && control.getClientRects().length);
        const first=controls[0], last=controls.at(-1);
        if (e.shiftKey && document.activeElement===first) {e.preventDefault();last?.focus();}
        else if (!e.shiftKey && document.activeElement===last) {e.preventDefault();first?.focus();}
      }
    });
    refresh(); activateTab(0);
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true; dialog?.destroy();
    badgeColors.destroy(); colorCodeTags.destroy(); linkCards.destroy(); orderedLists.destroy(); slashMenu.destroy(); paragraphStyle.remove();
    gutterHover.destroy();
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
