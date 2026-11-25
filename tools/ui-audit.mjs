/** Read-only browser audit. Missing prerequisites are failures, never an implicit pass. */
export function auditUI({ settings = false, menu = false, blocks = false, shell = true, titlebar = shell, topChrome = false,
  nativeMenu = false, overflow = false, bottom = false, panels = false, contentViews = false,
  documentActions = false, database = false, tabGroups = false, separators = false, controls = false, tabActions = false } = {}) {
  const failures = [], measurements = {};
  if(controls){
    const root=document.documentElement;
    for(const context of ['toolbar','dock','panel','content','popup']){
      for(const state of ['idle','hover','selected','selected-hover','pressed','focus'])for(const part of ['bg','fg']){
        const name=`--m-control-${context}-${state}-${part}`;
        if(!/^rgb\(/.test(root.style.getPropertyValue(name).trim()))failures.push(`control mapping missing or invalid: ${name}`);
      }
      for(const part of ['edge','focus-ring']){
        const name=`--m-control-${context}-${part}`;
        if(!/^rgb\(/.test(root.style.getPropertyValue(name).trim()))failures.push(`control mapping missing or invalid: ${name}`);
      }
    }
  }
  const visible = e => !!e && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0
    && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
  const requireNode = (selector, label, parent = document) => {
    const e = [...parent.querySelectorAll(selector)].find(visible);
    if (!e) failures.push(`${label}: required element missing or hidden (${selector})`);
    return e;
  };
  const rect = e => e?.getBoundingClientRect().toJSON();
  const intersects = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  function onScreen(e,label) {
    if(!e)return;
    const r=e.getBoundingClientRect();
    if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)failures.push(`${label}: outside viewport`);
    if(r.width>0&&r.height>0){
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
      if(!e.contains(hit))failures.push(`${label}: obscured`);
    }
  }
  const rgb = value => {
    if (value?.startsWith('color(srgb ')) {
      const c=value.slice(11,-1).trim().split(/[\s/]+/).map(Number);
      return [...c.slice(0,3).map(n=>n*255),c[3]??1];
    }
    return value?.match(/^rgba?\(([^)]+)\)/)?.[1].split(/[,\s/]+/).map(Number);
  };
  const luminance = c => c.slice(0, 3).map(n => n/255).map(n => n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
    .reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
  const ratio = (a,b) => {const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  // ADR027/035 record requested white chrome/bookmark colors, not a C28 contrast claim.
  const whiteToolbar = e => ['bug320','Aurora','Frost','thinking','owl','geek','fancy'].includes(document.body.getAttribute('mini-vlook-mode'))
    && !!e?.closest('#toolbar,.toolbar__window,.toolbar--settings,body.body--toolbar-hide [data-type="wnd"] > .fn__flex:has(> .layout-tab-bar),body.body--window [data-type="wnd"] > .fn__flex:has(> .layout-tab-bar),#layouts [data-type="wnd"] > .fn__flex > .layout-tab-bar:not(.layout-tab-bar--readonly) .item')
    && !e.closest('#minivlookToolbarOverflow,.b3-menu,.b3-menu__submenu');
  const white = fg => fg?.slice(0,3).every(n=>n===255)&&(fg[3]??1)===1;
  function backgrounds(e) {
    const layers=[];
    for (let p=e;p;p=p.parentElement) {
      const cs=getComputedStyle(p), bg=rgb(cs.backgroundColor);
      if (!bg) continue;
      layers.push(bg);
      if ((bg[3] ?? 1) >= .99) {
        let result=layers.pop();
        while(layers.length){const fg=layers.pop(),a=fg[3]??1;result=fg.slice(0,3).map((v,i)=>v*a+result[i]*(1-a));}
        return [result];
      }
    }
    return [];
  }
  function contrast(e,label) {
    if (!e) return;
    const fg=rgb(getComputedStyle(e).color), bgs=backgrounds(e);
    const stops=[...getComputedStyle(e).backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map(m=>rgb(m[0]));
    const opaque=stops.filter(c=>(c[3]??1)>=.99);
    if (opaque.length) bgs.splice(0,bgs.length,...opaque);
    if(!fg || !bgs.length){failures.push(`${label}: cannot resolve foreground/background`);return;}
    const min=Math.min(...bgs.map(bg=>ratio(fg,bg)));
    measurements[label]={color:getComputedStyle(e).color,contrast:Math.round(min*100)/100,rect:rect(e)};
    if(whiteToolbar(e)){
      measurements[label].policy='requested-white-toolbar';
      if(!white(fg))failures.push(`${label}: requested white toolbar foreground missing`);
    }else if(min<4.5) failures.push(`${label}: contrast ${min.toFixed(2)} < 4.5`);
  }
  const frontend=document.documentElement.dataset.frontend;
  const detached=document.body.classList.contains('body--window');
  if(topChrome){
    if(document.querySelector('[id^="toolbar-theme-style-codelabel"]'))failures.push('retired legacy toolbar controls must be absent');
    const pane=requireNode('.layout__center [data-type="wnd"] > .layout-tab-container','top editor container');
    const bars=[...document.querySelectorAll('.layout__center [data-type="wnd"] > .fn__flex > .layout-tab-bar')].filter(visible);
    if(!bars.length)failures.push('top tabs: required element missing or hidden');
    if(!detached&&document.body.classList.contains('body--toolbar-hide')){
      const docks=[...document.querySelectorAll('.layout__dockl:not(.layout--float),.layout__dockr:not(.layout--float)')].filter(visible);
      if(!docks.length)failures.push('top sidebar: required element missing or hidden');
      const panes=[...document.querySelectorAll('.layout__center [data-type="wnd"] > .layout-tab-container')].filter(visible);
      const top=panes.length?Math.min(...panes.map(e=>e.getBoundingClientRect().top)):null;
      measurements.topAlignment={editorTop:top,sidebars:docks.map(rect)};
      if(pane&&top!==null)docks.forEach(e=>{const delta=Math.abs(e.getBoundingClientRect().top-top);if(delta>1)failures.push(`top alignment: sidebar/editor differ by ${delta.toFixed(2)}px`);});
    }
    const ids=['minivlookToolbar'];
    ids.forEach(id=>{
      const button=requireNode(`#${id}`,`top button ${id}`);
      if(!button)return;
      const icon=requireNode('svg',`top icon ${id}`,button),bg=rgb(getComputedStyle(button).backgroundColor);
      const engaged=button.matches(':hover,:focus-visible,:active,[aria-expanded="true"]');
      if(!engaged&&(bg?.[3]??1)!==0)failures.push(`top button ${id}: idle background must be transparent`);
      if(icon){
        const fg=rgb(getComputedStyle(icon).color),bgs=backgrounds(icon);
        if(!fg||!bgs.length)failures.push(`top icon ${id}: cannot resolve colors`);
        else if(whiteToolbar(icon)){
          measurements[`top icon ${id}`]={policy:'requested-white-toolbar',contrast:Math.min(...bgs.map(bg=>ratio(fg,bg)))};
          if(!white(fg))failures.push(`top icon ${id}: requested white foreground missing`);
        }else if(Math.min(...bgs.map(bg=>ratio(fg,bg)))<3)failures.push(`top icon ${id}: contrast < 3`);
      }
    });
  }
  if(titlebar){
    const toolbar=requireNode('#toolbar,.toolbar__window,.toolbar--settings','title bar');
    if(toolbar){
      const style=getComputedStyle(toolbar),sample=toolbar.querySelector('.toolbar__item')||toolbar;
      const fg=rgb(getComputedStyle(sample).color),bg=rgb(style.backgroundColor);
      if(!fg||!bg||(fg[3]??1)<.99||(bg[3]??1)<.99)failures.push('native caption color: unresolved or transparent');
      else{
        const contrast=ratio(fg,bg);
        measurements.caption={sampleId:sample.id,color:getComputedStyle(sample).color,background:style.backgroundColor,contrast};
        if(whiteToolbar(sample)){
          measurements.caption.policy='requested-white-toolbar';
          if(!white(fg))failures.push('native caption color: requested white foreground missing');
        }else if(contrast<3)failures.push(`native caption color: contrast ${contrast.toFixed(2)} < 3`);
      }
      const bars=[...document.querySelectorAll('[data-type="wnd"] > .fn__flex > .layout-tab-bar')].filter(visible);
      if(!bars.length)failures.push('tab surface: required element missing or hidden');
      bars.forEach((bar,i)=>{
        const cs=getComputedStyle(bar);
        if(cs.backgroundImage!=='none')failures.push(`tab surface ${i}: document image in title bar`);
        if(!bar.classList.contains('layout-tab-bar--readonly')) {
          if((rgb(cs.backgroundColor)?.[3]??1)!==0)
            failures.push(`tab surface ${i}: opaque group block`);
          const parent=rgb(getComputedStyle(bar.parentElement).backgroundColor);
          if(!parent || (parent[3]??1)<.99)
            failures.push(`tab surface ${i}: missing contextual surface`);
        }
      });
    }
  }
  if(nativeMenu){
    const popup=requireNode('.b3-menu[data-name="tabList"]','native tab list');
    if(popup){
      onScreen(popup,'native tab list');
      const rows=[...popup.querySelectorAll('.b3-menu__item')].filter(visible);
      if(!rows.length)failures.push('native tab list: no visible rows');
      rows.forEach((row,i)=>{
        const label=requireNode('.b3-menu__label',`native menu label ${i}`,row);
        if(!row.matches('.b3-menu__item--disabled'))contrast(label,`native menu label ${i}`);
        [...row.querySelectorAll(':scope > .b3-menu__label,:scope > .b3-menu__icon')].forEach(child=>{
          const bg=rgb(getComputedStyle(child).backgroundColor);
          if(!bg||(bg[3]??1)!==0)failures.push(`native menu child ${i}: child paints separate background`);
        });
      });
    }
  }
  if(overflow){
    const toolbar=requireNode('#toolbar','overflow toolbar'),more=document.getElementById('barMore');
    requireNode('#drag','host drag/tab space');
    if(!more)failures.push('overflow: required more trigger missing');
    const ids=(more?.getAttribute('data-hideids')||'').split(',').filter(Boolean);
    if(ids.length&&!visible(more))failures.push('overflow: hidden entries have no reachable more trigger');
    const popup=document.getElementById('minivlookToolbarOverflow');
    measurements.overflow={ids,open:visible(popup),more:rect(more)};
    if(toolbar){
      const tr=toolbar.getBoundingClientRect();
      [...toolbar.children].filter(e=>visible(e)&&e!==popup).forEach(e=>{
        const r=e.getBoundingClientRect();
        if(r.left<-.5||r.right>innerWidth+.5||r.top<tr.top-.5||r.bottom>tr.bottom+.5)failures.push(`toolbar ${e.id}: clipped or outside row`);
      });
    }
    if(visible(popup)){
      onScreen(popup,'overflow popup');
      ids.forEach(id=>{
        const node=document.getElementById(id);
        if(!node||!popup.contains(node)||!visible(node))failures.push(`overflow ${id}: entry unavailable`);
        if(node?.getAttribute('data-entry-hidden')==='true')failures.push(`overflow ${id}: user-hidden entry exposed`);
      });
    }
  }
  if(bottom){
    const status=document.getElementById('status');
    if(!status)failures.push('status: required element missing');
    const docks=[...document.querySelectorAll('#dockLeft,#dockRight')].filter(visible);
    if(!docks.length)failures.push('bottom dock: required element missing');
    if(visible(status)){
      if(getComputedStyle(status).position!=='fixed'||Math.abs(status.getBoundingClientRect().height-24)>1)failures.push('status: expected 24px floating capsule');
      onScreen(status,'status capsule');
      const controls=[...status.children].filter(e=>visible(e)&&!e.classList.contains('fn__flex-1'));
      const sr=status.getBoundingClientRect();
      for(const e of controls){
        const r=e.getBoundingClientRect();
        if(r.top<sr.top-1||r.bottom>sr.bottom+1)failures.push(`status ${e.id||e.className}: outside row`);
        if(r.right>sr.left&&r.left<sr.right)docks.forEach(d=>{if(intersects({left:Math.max(r.left,sr.left),right:Math.min(r.right,sr.right),top:r.top,bottom:r.bottom},d.getBoundingClientRect()))failures.push('status/dock collision');});
      }
      for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++)if(controls[i].id!=='barDock'&&controls[j].id!=='barDock'&&intersects(controls[i].getBoundingClientRect(),controls[j].getBoundingClientRect()))failures.push('status controls overlap');
      [...status.querySelectorAll('.toolbar__item:not(.ft__error)')].filter(visible).forEach((e,i)=>contrast(e.querySelector('svg')||e,`status-control-${e.id||i}`));
    }else if(status&&status.getBoundingClientRect().height!==0)failures.push('hidden status still reserves height');
    measurements.bottom={status:rect(status),docks:docks.map(rect)};
  }
  if(panels){
    const pane=requireNode('#layouts .layout__center','center panel');
    const docks=[...document.querySelectorAll('#layouts .layout__dockl:not(.layout--float),#layouts .layout__dockr:not(.layout--float)')].filter(visible);
    if(!docks.length)failures.push('panel joins: sidebar prerequisite missing');
    [pane,...docks].filter(Boolean).forEach(e=>{
      const cs=getComputedStyle(e);
      if(cs.borderTopLeftRadius!=='0px'||cs.borderTopRightRadius!=='0px')failures.push('panel joins: attached top corner is rounded');
    });
    const splitters=[...document.querySelectorAll('#layouts .layout__resize')].filter(visible);
    if(!splitters.length)failures.push('panel joins: resize hit area missing');
    [...document.querySelectorAll('#layouts .layout--float')].filter(visible).forEach(e=>{
      const cs=getComputedStyle(e);
      if(cs.borderTopLeftRadius!=='6px')failures.push('panel joins: floating outer corner is not 6px');
    });
  }
  if(documentActions){
    const action=requireNode('.protyle-background__action','document title actions');
    if(action)for(const type of ['tag','icon','random']){
      const button=requireNode(`.b3-button[data-type="${type}"]`,`document action ${type}`,action);
      if(button){
        let opacity=1;for(let p=button;p;p=p.parentElement)opacity*=Number(getComputedStyle(p).opacity);
        if(opacity<.01)failures.push(`document action ${type}: transparent ancestor hides control`);
        onScreen(button,`document action ${type}`);contrast(button,`document-action-${type}`);
      }
    }
  }
  if(database){
    const table=requireNode('[data-av-type="table"]','database table');
    if(table){
      const container=requireNode('.av__container','database container',table);
      if(container){
        const style=getComputedStyle(container),expected=document.documentElement.dataset.uiDensity==='compact'?8:12;
        measurements.databaseGutter={left:Number(style.paddingLeft.replace(/px$/, '')),right:Number(style.paddingRight.replace(/px$/, '')),expected};
        if(Number(style.paddingLeft.replace(/px$/, ''))<expected||Number(style.paddingRight.replace(/px$/, ''))<expected)failures.push('database gutter: insufficient internal spacing');
      }
      const cell=requireNode('.av__cell','database cell',table);
      if(cell){
        const cs=getComputedStyle(cell);
        if(cs.borderRightStyle!=='solid'||Number(cs.borderRightWidth.replace(/px$/, ''))!==1)failures.push('database grid: expected 1px solid cell border');
      }
    }
  }
  if(tabActions){
    const toolbar=requireNode('#toolbar','tab actions toolbar');
    const bars=[...document.querySelectorAll('.layout__center [data-type="wnd"] > .fn__flex > .layout-tab-bar--readonly')].filter(visible);
    if(!bars.length)failures.push('tab actions: required visible action bar missing');
    const children=toolbar?[...toolbar.children]:[],drag=children.findIndex(e=>e.id==='drag');
    const controls=drag<0?[]:children.slice(drag+1).filter(e=>!['toolbarTitle','minivlookToolbarOverflow'].includes(e.id)&&visible(e));
    for(const bar of bars){
      const more=requireNode('[data-type="more"]','tab switch button',bar);onScreen(more,'tab switch button');
      const row=bar.parentElement.getBoundingClientRect(),tr=toolbar?.getBoundingClientRect();
      if(more&&document.body.classList.contains('body--toolbar-hide')&&tr&&row.top<tr.bottom&&row.bottom>tr.top){
        const rects=controls.map(e=>e.getBoundingClientRect()).filter(r=>r.top<row.bottom&&r.bottom>row.top);
        const gap=rects.length?Math.min(...rects.map(r=>r.left))-more.getBoundingClientRect().right:Infinity;
        measurements.tabActionGap=gap;
        if(gap<8-1)failures.push(`tab switch button: toolbar gap ${gap.toFixed(2)} < 8`);
        if(!bar.hasAttribute('data-mini-vlook-tab-reserve'))failures.push('tab actions: reserve measurement missing');
      }
    }
  }
  if(tabGroups){
    for(const [name,selector] of [['document','[data-type="wnd"] > .fn__flex > .layout-tab-bar:not(.layout-tab-bar--readonly)'],['database','.av__header .layout-tab-bar']]){
      const bar=requireNode(selector,`${name} tab group`);
      if(!bar)continue;
      const current=requireNode('.item--focus .item__text',`${name} current tab`,bar);
      contrast(current,`${name}-current-tab`);
      if(current && getComputedStyle(current.closest('.item')).boxShadow.includes('inset'))failures.push(`${name} tab: old inset underline`);
      [...bar.querySelectorAll('.item:not(.item--readonly) .item__text')].filter(visible).forEach((e,i)=>contrast(e,`${name}-group-tab-${i}`));
    }
  }
  if(separators){
    const toolbar=requireNode('#toolbar,.toolbar__window','separator toolbar');
    const nodes=[...document.querySelectorAll('#layouts .layout__resize')].filter(visible);
    if(!nodes.length)failures.push('separator: required visible resize area missing');
    measurements.separators=nodes.map(e=>{
      const r=e.getBoundingClientRect(),cs=getComputedStyle(e,'::after'),direction=e.getAttribute('data-mini-vlook-separator');
      if(!direction)failures.push('separator: layout controller marker missing');
      const tr=toolbar?.getBoundingClientRect();
      const intersectsToolbar=tr&&r.top<tr.bottom&&r.bottom>tr.top&&r.right>tr.left&&r.left<tr.right;
      const expected=direction==='vertical'&&intersectsToolbar?Math.max(0,Math.min(r.height,tr.bottom-r.top)):0;
      const start=Number(cs.top.replace(/px$/, ''));
      if(direction==='vertical' && (!Number.isFinite(start)||Math.abs(start-expected)>.5))failures.push('separator: visual line intrudes into toolbar or clips content');
        if(direction==='vertical' && start+parseFloat(cs.height)>r.height+.5)failures.push('separator: visual line extends past resize area and creates ancestor scrolling');
        if(cs.pointerEvents!=='none')failures.push('separator: visual line intercepts resize input');
      return {rect:rect(e),direction,top:cs.top,expected};
    });
  }
  if(shell){
    const toolbar=requireNode(detached?'.toolbar__window':'#toolbar','toolbar');
    requireNode('#minivlookToolbar','palette trigger');requireNode('#layouts','layouts');
    requireNode('.protyle-wysiwyg','editor');
    if(!detached)requireNode('#dockLeft,.layout__dockl','dock');
    measurements.frontend=frontend;measurements.toolbar=rect(toolbar);
    measurements.dock=rect(document.querySelector('#dockLeft'));
    if (!detached) {
      contrast(requireNode('#barWorkspace .toolbar__text','workspace label'),'workspace-label');
    }
    const tabs=[...document.querySelectorAll('[data-type="wnd"] > .fn__flex > .layout-tab-bar .item:not(.item--readonly) .item__text')].filter(visible);
    if (!tabs.length) failures.push('document tabs: required element missing or hidden');
    tabs.forEach((e,i)=>contrast(e,`tab-${i}`));
    [...document.querySelectorAll('.sy__file .counter')].filter(visible).forEach((e,i)=>contrast(e,`counter-${i}`));
    if(toolbar && document.body.classList.contains('body--toolbar-hide')) {
      if(getComputedStyle(toolbar).position!=='absolute')failures.push('hidden toolbar: host absolute positioning was overridden');
      const dock=document.querySelector('#dockLeft');
      if(dock && dock.getBoundingClientRect().top>toolbar.getBoundingClientRect().height+8)failures.push('hidden toolbar: duplicate top reservation');
    }
  }
  if(shell||contentViews){
    const views=[...document.querySelectorAll('.av__header .layout-tab-bar .item__text')].filter(visible);
    if(contentViews&&!views.length)failures.push('database view tabs: required element missing or hidden');
    views.forEach((e,i)=>contrast(e,`database-tab-${i}`));
  }
  if(menu){
    const popup=requireNode('#minivlookPaletteMenu','palette menu');
    if(popup){
      const r=popup.getBoundingClientRect(),w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
      measurements.menu={rect:rect(popup),scrollHeight:popup.scrollHeight,clientHeight:popup.clientHeight};
      if(r.left<7||r.top<7||r.right>w-7||r.bottom>h-7)failures.push('palette menu: outside viewport');
      const items=[...popup.querySelectorAll('[role="menuitemradio"]')];
      if(items.length!==11)failures.push(`palette menu: expected 11 options, found ${items.length}`);
      if(items.filter(e=>e.getAttribute('aria-checked')==='true').length!==1)failures.push('palette menu: expected exactly one selected option');
      for(const e of items){
        if(!e.textContent.trim())failures.push(`${e.id}: missing real label`);
        const ir=e.getBoundingClientRect();
        if(ir.top<r.top||ir.bottom>r.bottom)continue; // Scrollable items are checked after navigation in behavior tests.
        const top=document.elementFromPoint(ir.left+ir.width/2,ir.top+ir.height/2);
        if(!e.contains(top))failures.push(`${e.id}: menu item obscured`);
        contrast(e,e.id);
      }
    }
  }
  if(settings){
    const dialog=requireNode('.b3-dialog [role="dialog"]','actual settings dialog');
    if(dialog){
      if(!/设置/.test(dialog.textContent))failures.push('actual settings dialog: wrong dialog');
      contrast(requireNode('input.b3-text-field','settings input',dialog),'settings-input');
      const select=requireNode('select.b3-select','settings select',dialog);
      contrast(select,'settings-select');
      const checked=select?.querySelector('option:checked');
      if (!checked) failures.push('settings selected option: required element missing');
      else contrast(checked,'settings-selected-option');
      requireNode('input.b3-switch','settings switch',dialog);
      contrast(requireNode('.b3-label__text','settings helper text',dialog),'settings-description');
      contrast(requireNode('.config__side .b3-list-item--focus .b3-list-item__text','settings selected navigation',dialog),'settings-navigation');
      const focus=dialog.querySelector(':focus');measurements.settings={rect:rect(dialog),focus:focus?.className,focusShadow:focus?getComputedStyle(focus).boxShadow:null};
    }
  }
  if(blocks){
    const editor=requireNode('.protyle-wysiwyg','content editor');
    if(editor){
      for(const [name,sel] of Object.entries({heading:'[data-type="NodeHeading"]',list:'[data-type="NodeList"]',quote:'[data-type="NodeBlockquote"]',callout:'[data-type="NodeCallout"]',table:'table',code:'[data-type="NodeCodeBlock"]',keyboard:'kbd,[data-type="kbd"]',link:'a,[data-type="a"]',reference:'[data-type="block-ref"]'})){
        const e=requireNode(sel,`block ${name}`,editor);if(name==='keyboard')contrast(e,'keycap');
      }
    }
  }
  return {ok:failures.length===0,failures,measurements};
}
