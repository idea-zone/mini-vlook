// MV-BUG-0036 / C26..31. Pure color policy; the palette owns DOM/lifecycle.
export const controlContexts = ['toolbar', 'dock', 'panel', 'content', 'popup'];
export const controlStates = ['idle', 'hover', 'selected', 'selected-hover', 'pressed', 'focus'];
export const controlVariables = [
  ...controlContexts.flatMap(context => [
    ...controlStates.flatMap(state => ['bg','fg'].map(part=>`--m-control-${context}-${state}-${part}`)),
    `--m-control-${context}-edge`, `--m-control-${context}-focus-ring`,
  ]),
  ...['idle','hover','pressed'].flatMap(state=>['bg','fg'].map(part=>`--m-control-primary-${state}-${part}`)),
];
const valid = rgb => Array.isArray(rgb)&&rgb.length===3&&rgb.every(n=>Number.isFinite(n)&&n>=0&&n<=255);
export const blendColor = (a,b,amount) => a.map((n,i)=>n*amount+b[i]*(1-amount));
const luminance = rgb=>rgb.map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
  .reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
export function colorContrast(a,b){
  const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export function accessibleColor(bg,preferred,fallback,min=4.5){
  if(![bg,preferred,fallback].every(valid))throw Error('Invalid control RGB');
  for(let step=0;step<=20;step++){
    const candidate=blendColor(fallback,preferred,step/20);
    if(colorContrast(bg.map(Math.round),candidate.map(Math.round))>=min+.05)return candidate;
  }
  return colorContrast(bg,[0,0,0])>=colorContrast(bg,[255,255,255])?[0,0,0]:[255,255,255];
}
const css = rgb=>`rgb(${rgb.map(n=>Number(n.toFixed(5))).join(', ')})`;
export function deriveControlColors({accent1,accent2,surfaces={},foreground,dark=false,scale=1,toolbarForeground}={}){
  if(![accent1,accent2,foreground,...controlContexts.map(c=>surfaces[c])].every(valid)||!(scale>0&&scale<=1))
    throw Error('Invalid control palette');
  if(toolbarForeground!==undefined&&!valid(toolbarForeground))throw Error('Invalid toolbar foreground');
  const ratios=dark?{hover:.12,selected:.18,'selected-hover':.22,pressed:.26}:{hover:.08,selected:.12,'selected-hover':.16,pressed:.20};
  const tokens={};
  for(const context of controlContexts){
    const surface=surfaces[context],prefix=`--m-control-${context}`;
    const idle=accessibleColor(surface,foreground,foreground);
    for(const state of controlStates){
      const accent=state==='hover'?accent1:accent2;
      const bg=state==='idle'||state==='focus'?surface:blendColor(accent,surface,ratios[state]*scale);
      tokens[`${prefix}-${state}-bg`]=css(bg);
      tokens[`${prefix}-${state}-fg`]=css(context==='toolbar'&&toolbarForeground ? toolbarForeground : state==='idle'?idle:accessibleColor(bg,accent,idle));
    }
    tokens[`${prefix}-edge`]=css(context==='toolbar'&&toolbarForeground ? toolbarForeground : accessibleColor(surface,accent2,idle,3));
    tokens[`${prefix}-focus-ring`]=css(context==='toolbar'&&toolbarForeground ? toolbarForeground : accessibleColor(surface,accent2,idle,3));
  }
  const onPrimary=accessibleColor(accent2,foreground,foreground);
  for(const [state,amount] of [['idle',0],['hover',.08],['pressed',.14]]){
    const bg=blendColor(onPrimary,accent2,amount);
    tokens[`--m-control-primary-${state}-bg`]=css(bg);
    tokens[`--m-control-primary-${state}-fg`]=css(accessibleColor(bg,onPrimary,foreground));
  }
  return tokens;
}
