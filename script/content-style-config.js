import { defaultParagraphStyles, normalizeParagraphStyles } from './paragraph-style-config.js';

export const contentStyleKey = 'mvOptionContentStyle';
export const contentStyleOptions = {
  font: { label: '字体组合', values: {theme:'跟随主题',local:'系统',book:'书籍',zen:'正楷',yuan:'亲和',dyn:'活力',serif:'优雅',sans:'清新',ink:'手写'} },
  spacing: { label: '正文间距', values: {standard:'标准',compact:'紧凑',relaxed:'宽松'} },
  radius: { label: '圆角', values: {theme:'跟随主题',square:'直角',small:'小圆角',soft:'柔和圆角'} },
  paper: { label: '纸张纹理', values: {theme:'跟随主题',off:'关闭'} },
  alert: { label: '提示块', values: {theme:'跟随配色',soft:'柔和填充',split:'标题分区'} },
  table: { label: '表格', values: {theme:'跟随主题',lines:'简洁边线',striped:'隔行底色'} },
  blockRefStyle: { label: '块引用样式', attribute:'data-mv-content-block-ref-style', values: {link:'普通链接',reference:'引用链接',button:'紧凑按钮'} },
  badgeColorVisibility: { label: 'VLOOK 色号显示', attribute:'data-mv-content-badge-color-visibility', values: {always:'始终显示',cursor:'光标整行显示',item:'光标单个显示'} },
  slashMenuEnabled: { label: '多栏显示', group:'slash', attribute:'data-mv-slash-enabled', type:'boolean' },
  slashMenuColumns: { label: '显示列数', group:'slash', attribute:'data-mv-slash-columns', type:'integer', values:{1:'1 栏',2:'2 栏',3:'3 栏',4:'4 栏',5:'5 栏',6:'6 栏'} },
  blockRefBrackets: { label: '块引用显示 [[ 和 ]]', attribute:'data-mv-content-block-ref-brackets', type:'boolean' },
};
export const defaultContentStyle = Object.freeze({version:1,font:'theme',spacing:'standard',radius:'theme',paper:'theme',alert:'theme',table:'theme',blockRefStyle:'reference',blockRefBrackets:false,badgeColorVisibility:'item',slashMenuEnabled:true,slashMenuColumns:4,paragraphStyles:defaultParagraphStyles});
export function normalizeContentStyle(value) {
  const clean = {...defaultContentStyle};
  if (!value || typeof value !== 'object' || Array.isArray(value) || (value.version !== undefined && value.version !== 1)) return clean;
  for (const [key, option] of Object.entries(contentStyleOptions)) {
    if (option.type === 'boolean' ? typeof value[key] === 'boolean' : option.type === 'integer' ? Number.isInteger(value[key]) && Object.hasOwn(option.values, value[key]) : Object.hasOwn(option.values, value[key])) clean[key] = value[key];
  }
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

