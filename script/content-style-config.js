import { defaultParagraphStyles, normalizeParagraphStyles } from './paragraph-style-config.js';

export const contentStyleKey = 'mvOptionContentStyle';
const alertStyles = Object.freeze({simple:'简约',flat:'扁平','flat-up':'扁平_up',emphasis:'强调'});
const keycapStyles = Object.freeze({flat:'扁平','flat-inverse':'扁平_反转',raised:'立体','raised-inverse':'立体_反转'});
const tableStyles = Object.freeze({theme:'主题默认',book:'书籍',simple:'简洁',modern:'现代',flat:'扁平',contrast:'高比对','three-line':'三线表'});
export const contentStyleOptions = {
  font: { label: '字体组合', values: {theme:'跟随主题',local:'系统',book:'书籍',zen:'正楷',yuan:'亲和',dyn:'活力',serif:'优雅',sans:'清新',ink:'手写'} },
  spacing: { label: '正文间距', values: {standard:'标准',compact:'紧凑',relaxed:'宽松'} },
  radius: { label: '圆角', values: {theme:'跟随主题',square:'直角',small:'小圆角',soft:'柔和圆角'} },
  paper: { label: '纸张纹理', values: {theme:'跟随主题',off:'关闭'} },
  quote: { label: '引述块样式', group:'quotes', values: {outline:'线框',standard:'标准',gradient:'渐变',simple:'简约'} },
  quoteWidth: { label: '引述块宽度', group:'quotes', attribute:'data-mv-content-quote-width', values: {document:'与文档宽度保持一致',fit:'适应内容宽度并居中'} },
  alert: { label: '提示块', group:'alerts', values: alertStyles },
  table: { label: '表格', group:'table', values: tableStyles },
  tableWidth: { label: '表格宽度', group:'table', attribute:'data-mv-content-table-width', values:{auto:'根据内容自适应',full:'左右顶边（100%）'} },
  listTable: { label:'列表转表格样式', group:'list-table', attribute:'data-mv-content-list-table', values:tableStyles },
  listTableFullWidth: { label:'宽度 100%', group:'list-table', attribute:'data-mv-content-list-table-full-width', type:'boolean' },
  tabsStyle: { label: '页签样式', group:'tabs', attribute:'data-mv-content-tabs-style', values:{standard:'标准',modern:'现代',simple:'简约','simple-up':'简约_UP'} },
  keycapStyle: { label: '键帽质感', group:'keyboard', attribute:'data-mv-content-keycap-style', values:keycapStyles },
  counterStyle: { label: '计数任务质感', group:'counter', attribute:'data-mv-content-counter-style', values:keycapStyles },
  linkButtonStyle: { label: '链接样式质感', group:'link-buttons', attribute:'data-mv-content-link-button-style', values:{
    flat:'扁平',gradient:'渐变',raised:'轻浮雕',beveled:'立体','beveled-up':'立体_UP',
  } },
  linkButtonRadius: { label: '链接按钮圆角', group:'link-buttons', attribute:'data-mv-content-link-button-radius', values:{
    theme:'主题默认',rounded:'圆角矩形',capsule:'胶囊／体育场形状',
  } },
  linkButtonAutoCenter: { label:'只含按钮的段落自动居中', group:'link-buttons', attribute:'data-mv-content-link-button-auto-center', type:'boolean' },
  orderedListStyle: { label: '有序列表编号样式', group:'ordered-list', attribute:'data-mv-content-ordered-list-style', values:{
    'outline-a':'线框A','outline-b':'线框B','outline-c':'线框C',
    'emphasis-a':'强调A','emphasis-b':'强调B','emphasis-c':'强调C',standard:'标准',
  } },
  singleTagStyle: { label: '单级标签样式', group:'tags', attribute:'data-mv-content-single-tag-style', values:{standard:'标准',outline:'线框'} },
  multiTagStyle: { label: '多级标签样式', group:'tags', attribute:'data-mv-content-multi-tag-style', values:{standard:'标准',capsule:'胶囊',dynamic:'活力','dynamic-capsule':'活力+胶囊'} },
  blockRefStyle: { label: '块引用样式', attribute:'data-mv-content-block-ref-style', values: {link:'普通链接',reference:'引用链接',button:'紧凑按钮'} },
  badgeColorVisibility: { label: 'VLOOK 色号显示', attribute:'data-mv-content-badge-color-visibility', values: {always:'始终显示',cursor:'光标整行显示',item:'光标单个显示'} },
  slashMenuEnabled: { label: '多栏显示', group:'slash', attribute:'data-mv-slash-enabled', type:'boolean' },
  slashMenuColumns: { label: '显示列数', group:'slash', attribute:'data-mv-slash-columns', type:'integer', values:{1:'1 栏',2:'2 栏',3:'3 栏',4:'4 栏',5:'5 栏',6:'6 栏'} },
  blockRefBrackets: { label: '块引用显示 [[ 和 ]]', attribute:'data-mv-content-block-ref-brackets', type:'boolean' },
};
export const defaultContentStyle = Object.freeze({version:1,font:'theme',spacing:'standard',radius:'theme',paper:'theme',quote:'standard',quoteWidth:'document',alert:'emphasis',table:'theme',tableWidth:'auto',listTable:'theme',listTableFullWidth:true,tabsStyle:'standard',keycapStyle:'raised',counterStyle:'raised',linkButtonStyle:'flat',linkButtonRadius:'theme',linkButtonAutoCenter:true,orderedListStyle:'standard',singleTagStyle:'standard',multiTagStyle:'standard',blockRefStyle:'reference',blockRefBrackets:false,badgeColorVisibility:'item',slashMenuEnabled:true,slashMenuColumns:4,paragraphStyles:defaultParagraphStyles});
export function normalizeContentStyle(value) {
  const clean = {...defaultContentStyle};
  if (!value || typeof value !== 'object' || Array.isArray(value) || (value.version !== undefined && value.version !== 1)) return clean;
  for (const [key, option] of Object.entries(contentStyleOptions)) {
    const setting = value[key];
    if (option.type === 'boolean' ? typeof setting === 'boolean' : option.type === 'integer' ? Number.isInteger(setting) && Object.hasOwn(option.values, setting) : typeof setting === 'string' && Object.hasOwn(option.values, setting)) clean[key] = setting;
  }
  if (value.alert === 'soft') clean.alert = 'flat-up';
  if (value.alert === 'split') clean.alert = 'emphasis';
  if (value.quote === 'flat-up') clean.quote = 'gradient';
  if (value.quote === 'emphasis') clean.quote = 'simple';
  if (value.table === 'lines') clean.table = 'simple';
  if (value.table === 'striped') clean.table = 'modern';
  clean.paragraphStyles = normalizeParagraphStyles(value.paragraphStyles);
  return clean;
}

// Local counterparts of the eight official font styles. No @font-face or fetch:
// unavailable display fonts fall back to installed CJK/system faces.
export const contentFontStacks = {
  local: ['var(--v-f-fm-text-local)', 'var(--v-f-fm-h-local)', 'var(--v-f-fm-bd-local)'],
  book: ['var(--v-f-fm-text-book)', 'var(--v-f-fm-h-book)', 'var(--v-f-fm-bd-book)'],
  zen: ['"LXGW WenKai", "KaiTi", "STKaiti", serif','"DongFangDaKai", "KaiTi", "STKaiti", serif','"DongFangDaKai", "KaiTi", serif'],
  yuan: ['"HaoShenTi", "Microsoft YaHei", sans-serif','"HaoShenTi", "Microsoft YaHei", sans-serif','"HaoShenTi", "Microsoft YaHei", sans-serif'],
  dyn: ['"DingTalk JinBuTi", "Microsoft YaHei", sans-serif','"Smiley Sans", "Microsoft YaHei", sans-serif','"DingTalk JinBuTi", sans-serif'],
  serif: ['var(--v-f-fm-text-serif)','var(--v-f-fm-h-serif)','var(--v-f-fm-bd-serif)'],
  sans: ['var(--v-f-fm-text-sans)','var(--v-f-fm-h-sans)','var(--v-f-fm-bd-sans)'],
  ink: ['"WanKuTi", "KuaiLeTi", "KaiTi", cursive','"KuaiLeTi", "KaiTi", cursive','"WanKuTi", "KaiTi", cursive'],
};

