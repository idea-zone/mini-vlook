import {accessibleColor, blendColor} from './control-colors.js';

export const managementVariables = ['--m-ui-panel-fg', '--m-ui-panel-muted', '--m-ui-content-fg', '--m-ui-content-muted'];

export function deriveManagementColors({panel, content, foreground}) {
  const tokens = {};
  for (const [name, surface] of [['panel', panel], ['content', content]]) {
    const readable = accessibleColor(surface, foreground, foreground);
    const raised = blendColor(readable, surface, .03);
    const muted = accessibleColor(raised, blendColor(readable, surface, .65), readable);
    tokens[`--m-ui-${name}-fg`] = `rgb(${readable.join(', ')})`;
    tokens[`--m-ui-${name}-muted`] = `rgb(${muted.join(', ')})`;
  }
  return tokens;
}
