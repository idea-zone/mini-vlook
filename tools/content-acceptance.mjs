// Disposable real-host samples. Explicit identity is retained for exact cleanup.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const base=process.env.MINIVLOOK_ACCEPTANCE_URL || 'http://127.0.0.1:62992';
const statePath=new URL('../.cache/content-acceptance.json',import.meta.url);
const title='MV内容验收20261109';
const notebook='20261029225819-i0qgxgi';
async function api(path,data){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(!r.ok)throw Error(`HTTP ${r.status}`);const v=await r.json();if(v.code!==0)throw Error(v.msg||path);return v.data;}
const sql=stmt=>api('/api/query/sql',{stmt});
if(process.argv[2]==='create'){
 const existing=await sql(`SELECT id FROM blocks WHERE type='d' AND content='${title}'`);
 if(existing.length)throw Error('Acceptance title already exists; use recorded cleanup instead of overwriting.');
 const markdown=`# 正文与行内样式

这是独立验收文档，仅用于mini-vlook内容样式回归。**加粗**、*倾斜*、<u>下划线</u>、==高亮==、\`inline code\`、[官方文档](https://vlook-doc.pages.dev/)。

> 普通引用在浅深色下保持柔和背景。

## 五类提示块

> [!NOTE] 多行标题 LongTitleWithoutBreaksABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ
> 保留标题和正文间距，编辑区域缩窄后不能重叠。

> [!TIP] Tip
> 帮助完成任务的建议。

> [!IMPORTANT] Important
> 必须留意的关键信息。

> [!WARNING] Warning
> 需要立即关注的风险。

> [!CAUTION] Caution
> 操作可能产生的后果。

## 代码与表格

\`\`\`javascript
const longLine = "ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ";
console.log(longLine);
\`\`\`

| 名称 | 说明 | 状态 |
| --- | --- | --- |
| 可编辑单元格 | 表格应保持独立滚动与可读表头 | 正常 |
| 第二行 | 较长内容ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ | 保留 |
| 第三行 | 隔行底色验证 | 正常 |

## 卡片链接

> ### VLOOK官方链接卡片
> [打开官方文档](https://vlook-doc.pages.dev/)
> 长卡片内容ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMNOPQRSTUVWXYZ

## 图片

![主题图片](assets/siyuan-128-20210604092205-djd749a.png)
`;
 const id=await api('/api/filetree/createDocWithMd',{notebook,path:'/'+title,markdown});
 const state={base,id,notebook,title,created:new Date().toISOString()};
 await mkdir(new URL('../.cache/',import.meta.url),{recursive:true});await writeFile(statePath,JSON.stringify(state,null,2));
 let cards=[];
 for(let attempt=0;attempt<5;attempt++){
  cards=await sql(`SELECT id FROM blocks WHERE root_id='${id}' AND type='b' AND content LIKE '%VLOOK官方链接卡片%'`);
  if(cards.length)break;
  await new Promise(ok=>setTimeout(ok,400));
 }
 if(cards.length!==1)throw Error('Expected exactly one acceptance card. Document identity was recorded for cleanup.');
 await api('/api/attr/setBlockAttrs',{id:cards[0].id,attrs:{'custom-f':'card'}});
 state.card=cards[0].id;await writeFile(statePath,JSON.stringify(state,null,2));console.log(JSON.stringify(state));
}else if(process.argv[2]==='cleanup'){
 const state=JSON.parse(await readFile(statePath,'utf8'));
 if(state.base!==base||state.title!==title||state.notebook!==notebook)throw Error('Acceptance identity mismatch');
 const rows=await sql(`SELECT id,path,box,content FROM blocks WHERE id='${state.id}' AND type='d'`);
 if(rows.length!==1||rows[0].content!==title||rows[0].box!==notebook)throw Error('Expected acceptance document identity');
 await api('/api/filetree/removeDoc',{notebook,path:rows[0].path});
 state.cleaned=new Date().toISOString();await writeFile(statePath,JSON.stringify(state,null,2));console.log('Removed only '+state.id);
}else throw Error('Use create or cleanup');
