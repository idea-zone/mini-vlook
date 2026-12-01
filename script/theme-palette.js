import { getItem, setItems } from "./config.js";
import {controlVariables,deriveControlColors,accessibleColor} from './control-colors.js';
import {managementVariables, deriveManagementColors} from './management-colors.js';
import {documentTabVariables, deriveDocumentTabColors} from './document-tabs.js';
import {vlookEmphasisColorNames} from './theme-vlook-plugin.js';

const underlineColors = vlookEmphasisColorNames.map(name => [`--mv-inline-underline-ink-${name}`, `--m-ac-${name}`]);

export function contrastText(rgb) {
  const channels = rgb.slice(0, 3).map(v => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const l = channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000000' : '#ffffff';
}

/** One controller owns loading, UI and cleanup for this theme instance. */
export function createPalette(options) {
  const owner = window.theme;
  owner.destroyPalette?.();
  let destroyed = false, serial = 0, pending, active, unsaved = false;
  let activeLink;
  let trigger, menu, status, mountObserver;
  const cleanups = [];
  const root = document.documentElement;
  const dynamicVars = ['--m-ui-on-theme1', '--m-ui-on-theme2', '--m-ui-on-toolbar', '--m-ui-theme1-rgb', '--m-ui-theme2-rgb',
    '--m-ui-on-tab', '--m-ui-on-tab-active', '--m-ui-on-nav-active', '--m-ui-on-counter', '--m-ui-on-counter-hover',
    '--m-ui-on-toolbar-hover', '--m-ui-tab-idle-fg', '--m-ui-tab-current-fg', '--m-ui-tab-hover-fg',
    '--m-ui-action-fg', '--m-ui-action-hover-fg', '--m-ui-action-active-fg',
    '--m-ui-document-tab-current-fg', '--m-ui-document-tab-hover-fg', '--mv-ref-link-icon', '--mv-ref-link-icon-hover', ...controlVariables, ...managementVariables, ...documentTabVariables,
    '--mv-order-emphasis-bg', '--mv-link-button-theme-ink', ...underlineColors.map(([name]) => name)];
  const originalText = dynamicVars.map(name => [name, root.style.getPropertyValue(name), root.style.getPropertyPriority(name)]);
  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };
  function updateContrast() {
    const probe = document.createElement('span');
    probe.hidden = true;
    document.body.append(probe);
    const color = (name, under) => {
      probe.style.color = `var(${name})`;
      const value = getComputedStyle(probe).color;
      const rgb = value.match(/[\d.]+/g)?.map(Number);
      const channels=value.startsWith('color(srgb ') ? rgb?.slice(0,3).map(n=>n*255) : rgb?.slice(0,3);
      return under&&rgb?.length===4 ? channels.map((n,i)=>n*rgb[3]+under[i]*(1-rgb[3])) : channels;
    };
    const accents = [color('--m-theme1-background'),color('--m-theme2-background')];
    if (accents[1]?.length === 3) {
      const numberFill = accessibleColor([255,255,255], accents[1], [0,0,0]);
      root.style.setProperty('--mv-order-emphasis-bg', `rgb(${numberFill.join(', ')})`);
    }
    // Background icons leave both pseudo-elements available for compatibility
    // brackets and never add editable nodes or fetch an external resource.
    // Official SiYuan litheness iconRef; geometry copied verbatim (not the app logo).
    // https://github.com/siyuan-note/siyuan/blob/master/app/appearance/icons/litheness/icon.js
    // ISC notice: assets/licenses/siyuan-litheness-icons.LICENSE
    const referenceIcon = rgb => {
      const ink = rgb.map(n=>Math.round(Math.max(0,Math.min(255,n)))).join(',');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgb(${ink})" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>`;
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    };
    root.style.setProperty('--mv-ref-link-icon',referenceIcon(color('--a-c') || color('--m-d-fc')));
    root.style.setProperty('--mv-ref-link-icon-hover',referenceIcon(color('--a-o-c') || color('--m-d-fc')));
    // C39: the requested white ink is local to these palettes' top chrome.
    const toolbarForeground = active?.toolbarForeground === 'white' ? [255,255,255]
      : active?.toolbarForeground === 'graphite' ? [48,42,29] : undefined;
    const toolbarInk = toolbarForeground ? `rgb(${toolbarForeground.join(', ')})` : undefined;
    const background=color('--m-d-bc'), sidebar=color('--m-left-panel-bg-color'), toolbar=color('--m-menu-item-bg-color-1');
    const buttonFill = color('--v-btn-bg', background);
    if (buttonFill?.length === 3) root.style.setProperty('--mv-link-button-theme-ink', contrastText(buttonFill));
    const underlineInk = underlineColors.map(([name, accent]) => [name, contrastText(color(accent, background))]);
    for (const [name, ink] of underlineInk) root.style.setProperty(name, ink);
    const luminance=rgb=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
      .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const readable=(bg,preferred)=>{
      if (!bg || bg.length!==3) return null;
      for (const fg of [preferred,color('--m-d-fc')]) {
        if (!fg || fg.length!==3) continue;
        const a=luminance(fg),b=luminance(bg);
        if ((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5) return `rgb(${fg.join(',')})`;
      }
      return contrastText(bg);
    };
    // Read the final semantic surfaces; title-bar blending is not the tab oracle.
    for (const [target,surface,preferred] of [
      ['--m-ui-tab-idle-fg','--m-d-bc',null],
      ['--m-ui-tab-current-fg','--m-ui-tab-current-bg',null],
      ['--m-ui-tab-hover-fg','--m-ui-tab-hover-bg',null],
      ['--m-ui-document-tab-current-fg','--m-ui-document-tab-current-bg',null],
      ['--m-ui-document-tab-hover-fg','--m-ui-document-tab-hover-bg',null],
      ['--m-ui-action-fg','--m-d-bc',null],
      ['--m-ui-action-hover-fg','--m-ui-action-hover-bg',null],
      ['--m-ui-action-active-fg','--m-ui-action-active-bg',null],
    ]) {
      const bg=color(surface);
      const value=toolbarForeground&&target.startsWith('--m-ui-document-tab-') ? toolbarInk
        : bg ? `rgb(${accessibleColor(bg, surface.includes('hover')?accents[0]:accents[1],color('--m-d-fc')).join(',')})` : null;
      if (value) root.style.setProperty(target,value);
    }
    accents.forEach((rgb,i)=>{
      if (rgb?.length !== 3) return;
      root.style.setProperty(`--m-ui-on-theme${i+1}`, contrastText(rgb));
      root.style.setProperty(`--m-ui-theme${i+1}-rgb`, rgb.join(', '));
    });
    if (toolbar?.length === 3) root.style.setProperty('--m-ui-on-toolbar',toolbarForeground ? toolbarInk : contrastText(toolbar));
    if (accents[1] && background && sidebar && toolbar) {
      root.style.setProperty('--m-ui-on-tab',toolbarForeground ? toolbarInk : contrastText(toolbar));
      root.style.setProperty('--m-ui-on-tab-active',toolbarForeground ? toolbarInk : contrastText(color('--m-head-item-focus-bgcolor',toolbar)));
      root.style.setProperty('--m-ui-on-toolbar-hover',toolbarForeground ? toolbarInk : contrastText(color('--m-head-item-focus-bgcolor',toolbar)));
      root.style.setProperty('--m-ui-on-nav-active',contrastText(color('--b3-list-hover',background)));
      root.style.setProperty('--m-ui-on-counter',contrastText(color('--m-theme2-alt-0-8',sidebar)));
      root.style.setProperty('--m-ui-on-counter-hover',contrastText(color('--m-theme1-alt-0-8',sidebar)));
    }
    const tokens=deriveControlColors({accent1:accents[0],accent2:accents[1],
      surfaces:{toolbar,dock:color('--m-pn-c'),panel:sidebar,content:background,popup:color('--b3-menu-background')},
      foreground:color('--m-d-fc'),dark:root.dataset.themeMode==='dark',
      scale:Number(getComputedStyle(root).getPropertyValue('--m-control-tint-scale').trim())||1,toolbarForeground});
    for(const [name,value] of Object.entries(tokens))root.style.setProperty(name,value);
    const management = deriveManagementColors({panel:sidebar, content:background, foreground:color('--m-d-fc')});
    for (const [name, value] of Object.entries(management)) root.style.setProperty(name, value);
    const tabColors = deriveDocumentTabColors({toolbar, accent:accents[1], content:background,
      foreground:color('--m-d-fc'), ink:toolbarForeground, neutral:active?.mode === 'note'});
    for (const [name,value] of Object.entries(tabColors)) root.style.setProperty(name,value);
    probe.remove();
  }
  function updateState() {
    for (const option of options) {
      const item = document.getElementById(option.id);
      if (!item) continue;
      const checked = option.id === active?.id;
      item.setAttribute('aria-checked', String(checked));
      item.classList.toggle('button_on', checked);
      item.classList.toggle('button_off', !checked);
    }
    trigger?.setAttribute('aria-label', `主题配色：${active?.label || options[0].label}`);
  }
  function message(text = '') {
    if (status) { status.textContent = text; status.hidden = !text; }
  }
  function setMenuOpen(open) {
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    root.toggleAttribute('data-mv-palette-open', open);
  }
  function close(refocus = false) {
    if (!menu) return;
    setMenuOpen(false);
    if (refocus && trigger.isConnected) trigger.focus();
  }
  function position() {
    if (!menu || menu.hidden) return;
    const r = trigger.getBoundingClientRect();
    const width = Math.min(176, Math.max(0, innerWidth - 16));
    const below = innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const useAbove = below < 160 && above > below;
    const room = Math.max(0, useAbove ? above : below);
    menu.style.width = `${width}px`;
    menu.style.maxHeight = `${room}px`;
    menu.style.left = `${Math.max(8, Math.min(r.right - width, innerWidth - width - 8))}px`;
    menu.style.top = `${useAbove ? Math.max(8, r.top - 4 - Math.min(menu.scrollHeight, room)) : Math.max(8, r.bottom + 4)}px`;
  }
  function open(last = false) {
    setMenuOpen(true);
    position();
    const item = last ? menu.querySelector('[role="menuitem"]') : document.getElementById((active || options[0]).id);
    item?.focus();
  }
  async function persist(option) {
    try {
      await setItems(Object.fromEntries(options.map(o => [o.id, o.id === option.id ? '1' : '0'])));
      if (active === option) unsaved = false;
    } catch (error) {
      if (!destroyed && active === option) {
        unsaved = true;
        message('配色已应用，保存失败。请重新选择以重试。');
        if (menu) { setMenuOpen(true); position(); }
        console.error('[Mini-VLOOK]', error);
      }
    }
  }
  function select(option, save = true) {
    if (destroyed) return Promise.resolve(false);
    ++serial;
    pending?.cancel();
    message();
    if (active === option) {
      if (save) close(true);
      return unsaved && save ? persist(option).then(() => true) : Promise.resolve(true);
    }
    const request = serial;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.media = 'not all';
    link.href = option.href;
    link.dataset.miniVlookPending = option.id;
    let cancel;
    const loaded = new Promise(resolve => {
      let timer;
      const finish = ok => {
        clearTimeout(timer);
        link.onload = link.onerror = null;
        if (!ok) link.remove();
        resolve(ok);
      };
      cancel = () => finish(false);
      link.onload = () => finish(true);
      link.onerror = () => finish(false);
      timer = setTimeout(cancel, 10000);
    });
    pending = { link, cancel };
    document.head.append(link);
    return loaded.then(async ok => {
      if (destroyed || request !== serial) { link.remove(); return false; }
      pending = null;
      if (!ok) { message('配色加载失败，请重试。'); return false; }
      for (const old of document.querySelectorAll('link[id^="theme-color-style"]')) old.remove();
      link.id = option.styleId;
      link.setAttribute('topicfilter', option.id);
      delete link.dataset.miniVlookPending;
      link.media = 'all';
      activeLink = link;
      active = option;
      unsaved = false;
      document.body.setAttribute('mini-vlook-mode', option.mode);
      updateContrast();
      updateState();
      if (save) { close(true); await persist(option); }
      return true;
    });
  }
  function mount() {
    if (destroyed || trigger?.isConnected) return;
    const anchor = document.getElementById('barMore') || document.getElementById('toolbarEdit') || document.getElementById('windowControls')
      || document.querySelector('.toolbar__window .toolbar__item');
    if (!anchor?.parentElement) {
      if (!mountObserver) {
        mountObserver = new MutationObserver(mount);
        mountObserver.observe(document.body, { childList: true, subtree: true });
      }
      return;
    }
    mountObserver?.disconnect();
    mountObserver = undefined;
    trigger = document.createElement('button');
    trigger.id = 'minivlookToolbar';
    trigger.type = 'button';
    trigger.className = 'toolbar__item ariaLabel';
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'minivlookPaletteMenu');
    trigger.innerHTML = '<svg aria-hidden="true"><use href="#iconTheme"></use></svg>';
    anchor.before(trigger);
    menu = document.createElement('div');
    menu.id = 'minivlookPaletteMenu';
    menu.className = 'b3-menu minivlook-palette';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', '主题配色');
    menu.hidden = true;
    for (const option of options) {
      const item = document.createElement('button');
      item.type = 'button';
      item.id = option.id;
      item.className = 'minivlook-palette__item';
      item.setAttribute('role', 'menuitemradio');
      item.tabIndex = -1;
      item.textContent = option.label;
      listen(item, 'click', () => { void select(option); });
      menu.append(item);
    }
    const settings = document.createElement('button');
    settings.id = 'minivlookContentSettings';
    settings.type = 'button';
    settings.className = 'minivlook-palette__item minivlook-palette__settings';
    settings.setAttribute('role','menuitem');
    settings.tabIndex = -1;
    settings.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/></svg><span>内容样式设置</span>';
    listen(settings,'click',()=>{
      close();
      owner.contentStyle?.open(trigger);
    });
    menu.append(settings);
    status = document.createElement('div');
    status.className = 'minivlook-palette__status';
    status.setAttribute('role', 'status');
    status.hidden = true;
    menu.append(status);
    document.body.append(menu);
    listen(trigger, 'click', () => menu.hidden ? open() : close());
    listen(trigger, 'keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(e.key === 'ArrowUp'); }
    });
    listen(menu, 'keydown', e => {
      const items = [...menu.querySelectorAll('[role="menuitemradio"],[role="menuitem"]')];
      const index = items.indexOf(document.activeElement);
      let next;
      if (e.key === 'ArrowDown') next = (index + 1) % items.length;
      if (e.key === 'ArrowUp') next = (index - 1 + items.length) % items.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = items.length - 1;
      if (next !== undefined) { e.preventDefault(); items[next].focus(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      // Move back to the trigger before the browser performs its normal Tab step.
      if (e.key === 'Tab') close(true);
    });
    listen(document, 'pointerdown', e => {
      if (!menu.contains(e.target) && !trigger.contains(e.target)) close();
    }, true);
    listen(document, 'focusin', e => {
      if (!menu.contains(e.target) && !trigger.contains(e.target)) close();
    });
    listen(window, 'resize', position);
    listen(document, 'scroll', position, true);
    updateState();
  }
  const observer = new MutationObserver(updateContrast);
  observer.observe(root, { attributes: true, attributeFilter: ['data-theme-mode'] });
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    ++serial;
    pending?.cancel();
    activeLink?.remove();
    mountObserver?.disconnect();
    observer.disconnect();
    cleanups.forEach(fn => fn());
    close();
    trigger?.remove(); menu?.remove();
    document.body.removeAttribute('mini-vlook-mode');
    for (const [name, value, priority] of originalText) {
      if (value) root.style.setProperty(name, value, priority); else root.style.removeProperty(name);
    }
    if (owner.destroyPalette === destroy) delete owner.destroyPalette;
  }
  owner.destroyPalette = destroy;
  if (owner.eventTarget) listen(owner.eventTarget, 'destroy', destroy, { once: true });
  return {
    mount, select, destroy,
    get destroyed() { return destroyed; },
    restore() { return select(options.find(o => getItem(o.id) === '1') || options[0], false); },
  };
}
