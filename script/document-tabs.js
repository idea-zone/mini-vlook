import {accessibleColor, blendColor, colorContrast} from './control-colors.js';

export const documentTabVariables = ['--m-ui-document-tab-current-bg', '--m-ui-document-tab-edge', '--m-ui-document-tab-marker',
  '--m-ui-notebook-tab-idle-bg', '--m-ui-notebook-tab-current-bg', '--m-ui-notebook-tab-idle-fg', '--m-ui-notebook-tab-current-fg'];
const css = rgb => `rgb(${rgb.map(n => Number(n.toFixed(5))).join(', ')})`;

// C43: an accent surface for the current document, independent of content views.
export function deriveDocumentTabColors({toolbar, accent, content, foreground, ink, neutral = false}) {
  let bg = neutral ? content : blendColor(accent, toolbar, .45);
  const fg = ink || accessibleColor(bg, foreground, foreground);
  if (ink && !neutral) {
    const target = colorContrast(ink, [0,0,0]) > colorContrast(ink, [255,255,255]) ? [0,0,0] : [255,255,255];
    const initial = bg;
    for (let step = 0; step <= 20; step++) {
      bg = blendColor(target, initial, step / 20);
      if (colorContrast(bg.map(Math.round), ink) >= 4.55) break;
    }
  }
  const bookmark = amount => {
    let surface = neutral ? (amount === .8 ? content : blendColor(foreground, content, .08)) : blendColor(accent, content, amount);
    // Preserve graphite readability without darkening the requested white tabs.
    if (ink && !ink.every(n => n === 255)) {
      const target = colorContrast(ink, [0,0,0]) > colorContrast(ink, [255,255,255]) ? [0,0,0] : [255,255,255];
      const original = surface;
      for (let step = 0; step <= 20; step++) {
        surface = blendColor(target, original, step / 20);
        if (colorContrast(ink, surface.map(Math.round)) >= 4.55) break;
      }
    }
    return surface;
  };
  const idle = bookmark(.6), current = bookmark(.8);
  return {
    // Reference notebook tabs: a pale solid tab and a deeper current tab.
    // Keep Note's neutral hierarchy and the explicitly requested chrome ink.
    '--m-ui-notebook-tab-idle-bg': css(idle),
    '--m-ui-notebook-tab-current-bg': css(current),
    '--m-ui-notebook-tab-idle-fg': css(ink || accessibleColor(idle, foreground, foreground)),
    '--m-ui-notebook-tab-current-fg': css(ink || accessibleColor(current, foreground, foreground)),
    '--m-ui-document-tab-current-bg': css(bg),
    '--m-ui-document-tab-current-fg': css(fg),
    '--m-ui-document-tab-edge': css(blendColor(fg, bg, .4)),
    '--m-ui-document-tab-marker': css(accessibleColor(bg, accent, fg, 3)),
  };
}
