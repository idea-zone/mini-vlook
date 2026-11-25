# 设置入口与引用视觉续修

2026-11-12，0055/0036、C69/ADR049/T29，v1.0.8草稿/产品3.7.5保持。[用户选择及参考](../../sources/20261112_引用视觉优化/需求.md)为SOURCE/DECIDED，前轮85项与C68证据独立保留。

## 实现及原因

OBSERVED：入口边框直接消费深前景并居中；普通链接无图标/下划线；紧凑按钮使用控件选中态，边界和文字偏重；括号缺少显式字体继承及光学抬升。

本轮VERIFIED（自动和所见实景范围）：入口左对齐/30px/6px圆角及18%前景弱边，沿用弹出菜单交互角色。link用主题色SVG背景图、1px实线下划线和0.14em偏移，背景no-repeat与box-decoration-break:slice使图标只用于开头，背景尺寸0.85em、前缀留白1.05em。两侧伪元素仍显示可选括号，font:inherit、position:relative/top:-0.06em，不改变行盒。

button改正文色、主题链接色轻填充：浅色6%、暗色10%，hover10%/14%；边框默认14%主题色、hover22%，1px、0.35em角、0 0.3em padding，无阴影/位移动效。引用链接reference的细虚线政策保持。

SVG由已有配色更新流程生成24×24数据URI，使用解析后的--a-c和--a-o-c；--mv-ref-link-icon及--mv-ref-link-icon-hover纳入原动态变量恢复，含原值/priority。未新增监听器、节点、网络资源或配置字段。原生span、目标、静动态标记、处理器及PDF/虚拟引用/数据库标签/自定义徽章隔离保持。

## 本轮实际命令

NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=0055 tools/tests/content-settings.test.mjs`：先红1/3，捕获入口center与图标缺失；基础修复绿3/3。[红日志](evidence/red.txt)。随后增加多字体与实际色值测试，最终结果以下列专项为准。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/content-settings.test.mjs`：9/9，0失败/跳过；[日志](evidence/targeted.txt)。264组合包含图标/下划线、轻填充实际RGB混合、边框/行高/换行/括号、132次hover及对应SVG颜色；原排除项、节点身份与onclick保留。
- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=C69 tools/tests/content-settings.test.mjs`：最终1/1；[日志](evidence/fonts.txt)。4字体（主题继承、系统、书籍变量、等宽）×3字号（12/16/24）×2字重×3样式×2括号=144组合，检查字体/字号/字重/行高继承、抬升及原生段落行盒一致；同时验证SVG解码及卸载恢复原变量/important。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：86/86、0失败/跳过；[日志](evidence/full.txt)。历史85项独立。
- `node tools/theme-check.mjs`：56文件，dangling/missingOfficial/perThemeMissing/syntax均0；[日志](evidence/static.txt)。
- `node --check script/theme-palette.js`：通过。
- `git diff --check -- script/theme-palette.js styles/vlook-content.css styles/v-dock-settings.css tools/tests/content-settings.test.mjs`：通过；最终文档/链接与恢复比较见evidence/diff.txt。

中途发现与处理：多字体夹具最初只有引用段落带data-node-id，额外触发宿主段落padding/line-height，修正基线段同结构后再比较，没有放宽行高要求。SVG最初只有viewBox、解码自然尺寸为150×150，补width/height=24后通过；实际背景显示尺寸仍按em。

## Computer Use 与恢复

60414真实“排版元素”文档，实际所见VERIFIED：

- Bug320明亮：弱边左对齐入口、轻标签及括号、图标链接与下划线；暗色：链接与轻标签。
- Frost明暗、Note明亮：轻标签；Note暗色、Thinking暗色：无括号图标链接；Thinking明亮：细虚线引用及抬升括号。并非四配色下三样式全组合实景。
- Thinking暗色真实链接悬浮仍打开目标20200812220555-lj3enxa的原生预览，从“在新页签中打开”进入“请从这里开始”；随后关闭新增页签。[预览](evidence/native-hover.png)、[目标](evidence/native-target.png)。未编辑笔记数据。

恢复：Bug320明亮、原两页签/活动“排版元素”、原大纲/智能体面板、scrollTop540、内容偏好button/true及其余字段与测试前一致，顶栏布局和1280×720视口未改变，底栏保持显示。加载最终脚本时执行过浏览器reload，宿主重建页签UUID；按文档标题/活动状态核对，未宣称UUID不变。临时目标页签与浏览器页已关闭。[初态](evidence/baseline.json)、[恢复](evidence/restored.json)、[截图](evidence/restored.png)。

待验证：完整实景矩阵、真实长引用换行后的图标绘制、多字体光学对齐/裁切、真实PDF/复杂嵌套/独立阅读预览及历史发布门禁。264/144夹具只证明所列自动范围，缺陷保持待验证。

![弱化后的设置入口](evidence/entry-bug320-light.png)

![普通链接图标与下划线](evidence/link-brackets-bug320-light.png)
