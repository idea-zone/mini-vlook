// Read-only audit shared by isolated regression fixtures and Computer Use.
export function auditManagementUI(scene) {
  const failures = [], measurements = {};
  const rgb = value => {
    if (value.startsWith('#')) {
      let hex = value.slice(1);
      if (hex.length === 3) hex = [...hex].map(c => c + c).join('');
      return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    }
    const numbers = value.match(/[\d.]+/g)?.map(Number) || [];
    return value.startsWith('color(srgb ') ? numbers.slice(0, 3).map(n => n * 255) : numbers.slice(0, 3);
  };
  const contrast = (a, b) => {
    const luminance = c => c.map(n => n / 255).map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
      .reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
  };
  const visible = e => {
    if (!e) return false;
    const r = e.getBoundingClientRect(), style = getComputedStyle(e);
    for (let ancestor = e; ancestor; ancestor = ancestor.parentElement) {
      if (Number(getComputedStyle(ancestor).opacity) === 0) return false;
    }
    return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight
      && style.visibility !== 'hidden' && style.display !== 'none';
  };
  const required = (selector, parent = document) => {
    const element = [...parent.querySelectorAll(selector)].find(visible);
    if (!element) failures.push(`Required visible element missing: ${selector}`);
    return element;
  };
  const background = e => {
    let result = [255, 255, 255];
    const ancestors = [];
    for (let node = e; node; node = node.parentElement) ancestors.unshift(node);
    for (const node of ancestors) {
      const paint = getComputedStyle(node).backgroundColor, channels = rgb(paint);
      const values = paint.match(/[\d.]+/g)?.map(Number) || [];
      const alpha = values.length === 4 ? values[3] : 1;
      if (channels.length === 3) result = channels.map((n, i) => n * alpha + result[i] * (1 - alpha));
    }
    return result;
  };
  const readable = (selector, parent) => {
    const e = required(selector, parent);
    if (!e) return;
    const ratio = contrast(rgb(getComputedStyle(e).color), background(e));
    measurements[selector] = {contrast: ratio, background: background(e)};
    if (!Number.isFinite(ratio) || ratio < 4.5) failures.push(`${selector}: contrast ${ratio}`);
  };
  const bounds = e => {
    if (!e) return;
    const r = e.getBoundingClientRect();
    measurements.bounds = r.toJSON();
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) failures.push('Dialog outside viewport');
  };
  if (scene === 'main') {
    for (const side of ['l', 'r']) {
      const panel = required(`.layout__dock${side} .dockPanel`);
      if (panel) {
        const expected = rgb(getComputedStyle(panel).getPropertyValue('--m-control-panel-idle-bg').trim());
        const actual = background(panel);
        if (expected.some((n, i) => Math.abs(n - actual[i]) > 1)) failures.push(`Dock ${side}: incorrect surface`);
        measurements[`dock-${side}`] = {expected, actual};
      }
    }
    const panels = [...document.querySelectorAll('.dockPanel')].filter(visible);
    for (const plugin of panels) {
      const sample = required(':scope > :first-child', plugin);
      if (sample) {
        const expected = background(plugin), actual = background(sample);
        if (expected.some((n, i) => Math.abs(n - actual[i]) > 1)) failures.push('Standard plugin background differs from Dock');
        readable(':scope > :first-child', plugin);
      }
    }
  } else {
    const roots = {settings: '[data-key="dialog-setting"] .b3-dialog__container',
      history: '[data-key="dialog-history"] .b3-dialog__container',
      template: '.b3-dialog:has(.template-manager) .b3-dialog__container'};
    const root = required(roots[scene] || '[data-unknown-management-scene]');
    bounds(root);
    if (root) {
      const selectors = {settings: ['.config__side .b3-list-item--focus', '.config-name', '.b3-label__text', 'input.b3-text-field'],
        history: ['.layout-tab-bar .item--focus', '.history__action'],
        template: ['.template-manager__context', '.template-manager__source', '.template-manager__search']}[scene] || [];
      selectors.forEach(selector => readable(selector, root));
      const empty = root.querySelector('.history__panel--empty');
      measurements.emptyHistory = !!empty;
      for (const element of [...root.querySelectorAll('input, select, textarea, button')].filter(visible).slice(0, 12)) {
        if (element.disabled || element.getAttribute('aria-disabled') === 'true') continue;
        const r = element.getBoundingClientRect();
        // Ignore controls in the clipped portion of a host scroll container.
        if (r.top < measurements.bounds.top || r.bottom > measurements.bounds.bottom) continue;
        const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        if (!element.contains(hit)) failures.push(`Control obscured: ${element.getAttribute('aria-label') || element.className}`);
      }
    }
  }
  return {ok: failures.length === 0, failures, measurements};
}
