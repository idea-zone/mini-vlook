// Reproducible CSS selector matrix; role colors are calculated by control-colors.js.
import {writeFileSync} from 'node:fs';
import {controlContexts,controlStates} from '../script/control-colors.js';
const surfaces={toolbar:'var(--m-menu-item-bg-color-1)',dock:'var(--m-pn-c)',panel:'var(--m-left-panel-bg-color)',content:'var(--m-d-bc)',popup:'var(--b3-menu-background)'};
const scopes={content:':root, .protyle, .protyle-toolbar, .protyle-background__action, .av__header, .config__panel, [data-key="dialog-setting"] .config__side, [data-key="dialog-setting"] .config__tab-wrap, [data-key="dialog-setting"] .b3-label, [data-key="dialog-history"] .b3-dialog__container, [data-key="dialog-historycompare"] .b3-dialog__container, .b3-dialog:has(.template-manager) .b3-dialog__container',
  dock:'#dockLeft, #dockRight, #status, .b3-dialog__container, .b3-label, .fixture-surface',
  panel:'.block__icons, .layout__dockl, .layout__dockr, .layout__dockb, #layouts .dockPanel, .template-manager__sidebar, [data-key="dialog-history"] .history__side',
  toolbar:'.card__main > .block__icons, #toolbar, .toolbar__window, .toolbar--settings, [data-type="wnd"] > .fn__flex:has(> .layout-tab-bar)',
  popup:'.b3-menu, .b3-menu__submenu, #toolbar > #minivlookToolbarOverflow, .block__popover'};
const rules=[];
const rule=(selector,entries)=>rules.push(`${selector} {\n${Object.entries(entries).map(([k,v])=>`  ${k}: ${v};`).join('\n')}\n}`);
const fallback={'--m-control-tint-scale':1};
for(const c of controlContexts){
  for(const s of controlStates){fallback[`--m-control-${c}-${s}-bg`]=surfaces[c];fallback[`--m-control-${c}-${s}-fg`]='var(--m-d-fc)';}
  for(const part of ['edge','focus-ring'])fallback[`--m-control-${c}-${part}`]='var(--m-d-fc)';
}
for(const s of ['idle','hover','pressed']){
  fallback[`--m-control-primary-${s}-bg`]='var(--m-theme2-background)';fallback[`--m-control-primary-${s}-fg`]='var(--m-ui-on-theme2)';
}
rule(':root',fallback);
for(const [c,selector] of Object.entries(scopes)){
  const aliases={};
  for(const s of controlStates)for(const p of ['bg','fg'])aliases[`--m-control-${s}-${p}`]=`var(--m-control-${c}-${s}-${p})`;
  for(const p of ['edge','focus-ring'])aliases[`--m-control-${p}`]=`var(--m-control-${c}-${p})`;
  rule(selector,aliases);
}
// Detached flashcards retain a content-colored header instead of the main toolbar.
const detachedAliases={};
for(const state of controlStates)for(const part of ['bg','fg'])detachedAliases[`--m-control-${state}-${part}`]=`var(--m-control-content-${state}-${part})`;
for(const part of ['edge','focus-ring'])detachedAliases[`--m-control-${part}`]=`var(--m-control-content-${part})`;
rule('html[data-frontend="desktop-window"] body.body--window .card__main:not(.fullscreen) > .block__icons',detachedAliases);
// Embedded review tabs are content tools; a fullscreen review remains a title bar.
rule('#layouts .layout-tab-container > [data-id] > .card__main:not(.fullscreen) > .block__icons',detachedAliases);
// Native database action groups and entry fields belong to their content surface.
rule('.av .av__row--header > .block__icons, .protyle-db-row > .block__icons, .protyle-db-row__body .block__icons',detachedAliases);
const control=':is(.toolbar__item, .dock__item, .block__icon, .block__logo, .protyle-breadcrumb__item, .protyle-breadcrumb__icon, .b3-list-item__action, .protyle-toolbar__item, .protyle-icon, .b3-button, .b3-menu__item, .minivlook-palette__item, .config__side .b3-list-item)';
const skip=':not(#closeWindow, .ft__error, .ft__warning, .b3-menu__item--warning, .b3-button--error, .b3-button--warning, [data-topbar-custom="true"], [style*="color" i], [style*="background" i], [data-topbar-custom="true"] *)';
const disabled=':is(:disabled, [disabled], [aria-disabled="true"], .b3-menu__item--disabled, .b3-menu__item--readonly, .b3-button--disabled, .toolbar__item--disabled, .block__icon--disabled)';
const selected=':is([aria-pressed="true"], [aria-selected="true"], [aria-checked="true"], [aria-expanded="true"], .toolbar__item--active, .dock__item--active, .dock__item--activefocus, .block__icon--active, .protyle-breadcrumb__item--active, .protyle-toolbar__item--current, .b3-menu__item--selected, .b3-list-item--focus, [data-mini-vlook-action-open], .button_on)';
const base=`html ${control}${skip}`,eligible=`${base}:not(${disabled})`;
rule(base,{'--m-control-paint':'transparent','--m-control-ink':'var(--m-control-idle-fg)','--m-control-inset':'0 0 0 0 transparent',
  color:'var(--m-control-ink)','background-color':'var(--m-control-paint)','border-radius':'var(--b3-border-radius)',
  'box-shadow':'var(--m-control-inset)',transition:'color 120ms, background-color 120ms, box-shadow 120ms'});
for(const [s,selector] of [['hover',':is(:hover, .b3-menu__item--current)'],['selected',selected],['selected-hover',selected+':is(:hover, .b3-menu__item--current)'],['pressed',':active']]){
  rule(eligible+`:where(${selector})`,{'--m-control-paint':`var(--m-control-${s}-bg)`,'--m-control-ink':`var(--m-control-${s}-fg)`,
    '--m-control-inset':'inset 0 0 0 1px color-mix(in srgb, var(--m-control-edge) 35%, transparent)'});
}
rule(eligible+':focus-visible',{outline:'2px solid var(--m-control-focus-ring)','outline-offset':'-2px'});
rule(base+disabled,{'--m-control-paint':'transparent','--m-control-ink':'var(--m-control-idle-fg)','--m-control-inset':'0 0 0 0 transparent'});
rule(base+' > :is(svg, .b3-menu__label, .b3-menu__icon, .b3-list-item__text, .b3-list-item__graphic, .protyle-breadcrumb__text):not([style*="color" i], [style*="background" i])',
  {color:'inherit','background-color':'transparent',transform:'none'});
// Native caption samples the parent; state ink belongs to the visible glyph.
rule('#barWorkspace, .toolbar__window .toolbar__item:not([style*="color" i])',{color:'var(--m-ui-on-toolbar)'});
rule('.toolbar__window .toolbar__item > svg:not([style*="color" i])',{color:'var(--m-control-ink)'});
rule('#barWorkspace > :is(.toolbar__text,.toolbar__svg)',{color:'var(--m-control-ink)'});
const primary=eligible+'.b3-button:not(.b3-button--cancel, .b3-button--outline, .b3-button--text):not(.protyle-background__action > *)';
for(const [s,selector] of [['idle',''],['hover',':hover'],['pressed',':active']])
  rule(primary+selector,{'--m-control-paint':`var(--m-control-primary-${s}-bg)`,'--m-control-ink':`var(--m-control-primary-${s}-fg)`});
rule(':root, html[data-theme-mode="dark"]',{'--b3-switch-checked':'var(--m-control-primary-idle-fg)',
  '--b3-switch-checked-background':'var(--m-control-primary-idle-bg)','--b3-switch-checked-hover':'var(--m-control-primary-hover-bg)',
  '--b3-switch-checked-hover2':'color-mix(in srgb, var(--m-control-primary-hover-bg) 12%, transparent)'});
rule('.b3-select option:checked, :is(.body--windows,.body--linux) .b3-select option:checked',
  {color:'var(--m-control-selected-fg)','background-color':'var(--m-control-selected-bg)'});
rule('.b3-switch:focus-visible',{outline:'2px solid var(--m-control-focus-ring)','outline-offset':'3px'});
rule('#closeWindow:is(:hover,:active), .b3-menu__item--warning:not([disabled], [aria-disabled="true"]):is(:hover,:focus-visible)',
  {color:'var(--b3-theme-error)','background-color':'color-mix(in srgb, var(--b3-theme-error) 12%, var(--m-control-idle-bg))'});
// Host tooltip otherwise covers the first row of our open palette.
rule('body:has(#minivlookToolbar[aria-expanded="true"]) #tooltip',{visibility:'hidden'});
rules.push(`@media (prefers-reduced-motion: reduce) {\n${base} { transition: none; }\n}`);
writeFileSync(new URL('../styles/v-control-states.css',import.meta.url),`/* MV-BUG-0036: generated by tools/control-style.mjs; colors from control-colors.js. */\n${rules.join('\n')}\n`);
