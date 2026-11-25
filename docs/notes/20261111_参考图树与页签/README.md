# 参考图：彩虹文档树与实色书签页签

2026-11-11；本轮已执行范围VERIFIED，版本仍草稿。两张参考图为SOURCE；用户确认“保留八色循环，按图调整色带形状和缩进”为DECIDED。关联MV-BUG-0049/0020，沿用v1.0.8草稿。

目标：根行粗色块、展开子行细线在同一轨道；保持宿主层级缩进。页签按参考图采用同色系实底、当前项明显抬高、平直底边接贯穿色线，新增/更多同形；数据库/设置与底栏已有修复保持。

开工时验证NOT_RUN；以下追加的是本轮实际结果，与早轮67/67分开。


## 实施结论与证据（限定范围VERIFIED）

- 树：之前根行margin-inline=0，子行仍为8px，导致根色块x42、子线x50。统一已标记行的横向边距，让轨道x相同；子行1px线向上下各延伸1px连接行间隙，根行8px实色块叠加同轨细线。层级继续由宿主深度padding控制，旧嵌套树子ul清除额外横向偏移。保留八色编号、悬停、选择及生命周期，根色块恢复旧八种不透明色。
- 页签：改为32px当前/24px后台，紧凑28/20px，顶部差8px（本次参考图替代前轮4px政策）。两者下边接在3px色线顶边；使用host高度token或42/34px回退维持外层行高。小上圆角4px、下角0、无卡片阴影和顶部短标记；闲置/当前分别为第二强调色与内容底色60%/80%混合，hover不移动/不跳色。新增/更多24px（紧凑20px）与后台项对齐，原生spacer保留右侧更多位置。
- 独立窗口保留宿主旧策略，数据库/设置页签隔离。Note保持中性黑白层次；已有指定白字配色沿用白色政策并扩展至未融合实色书签，未宣称浅色白字满足4.5。其余普通/graphite配色仍按4.5约束选择前景/微调表面；全局raised、设置正文底色和底栏规则不改。

### 自动验证与早期失败

实际PowerShell命令：

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/appearance-browser.test.mjs tools/tests/palette-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern '22 palettes have readable|tab groups blend|reference bookmark strip|database gutters|tops differ|continuous track' tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/document-tabs.js
node tools/theme-check.mjs
git diff --check -- script/document-tabs.js styles/v-dock-file-tree.css.css styles/v-ui-surfaces.css tools/ui-audit.mjs tools/tests/appearance-browser.test.mjs tools/tests/palette-browser.test.mjs
```

首轮两个文件21/29：旧透明/正文当前底色预期未全部更新、独立窗口误套主窗口高度、旧几何负例不再触发，以及Joint深色graphite在新底色4.22。修复作用域、按新实色政策更新断言、负例直接注入51px行高以继续捕获原9px对齐缺陷；graphite保持4.5阈值并调整表面。参考图白字按明确颜色政策记录实际对比，不冒充阈值通过。另一次新树轨道断言发现block margin合并会造成1px重叠，改为检查连续无间隙（flex虚拟树仍严格相接）。

[最终专项](evidence/targeted-final.txt)6/6；[最终完整](evidence/regression-final.txt) **68/68，0跳过**。新增回归验证root/child/grandchild共轨、8px/1px宽度、连续无缝和独立层级缩进；页签11配色明暗两密度两模式的8px高度差、平底、无阴影、3px连接线、外层42/34px、宿主token缺失、hover不跳和数据库/设置/独立窗口隔离。原生按钮handler、色彩切换重载及销毁回归继续通过。theme-check：56文件，dangling/missingOfficial/perThemeMissing/syntax均0；JS语法及diff检查通过。

### Computer Use：49717实际工作区

本轮基线由DOM及baseline.json重新读取，已与上一轮不同：Bug320/light、融合、notes2，第一/第三笔记本展开，第二笔记本关闭，compact=false。未依据上一轮恢复结果推断本轮初态。

1. 真实展开第二笔记本与“测试全部字段迁移”，观察根/子/孙三级轨道均x42，宽8/1/1，内容缩进逐级增加，色带连续且同组沿用同色，见 [三级树](evidence/tree-expanded.jpg)。随后还原新增展开状态。
2. 未融合浅色实色书签、贯穿底线与右侧更多位置见 [参考样式](evidence/bug320-light-separate.jpg)，深色见 [截图](evidence/bug320-dark-separate.jpg)。已有“全新的开始”与notes2切换后回到notes2；点击右侧页签列表，真实菜单包含两个文档，Escape关闭；未点击新建以免创建用户数据。
3. 标准融合实际row42，后台24、当前32、按钮24，底边39；新增/页签切换保持分居左/右。第一轮shadow底线在融合层级中未清晰显示，改为两段原生bar的3px下边框后重新检查；[最终恢复图](evidence/restored.jpg)可见连续底线。紧凑融合实际row34、高20/28/20、底边31，见 [截图](evidence/bug320-dark-compact-fused.jpg)。
4. 已打开真实编辑器设置，确认原内容底色分组仍正常，见 [设置](evidence/settings-unchanged.jpg)；底栏保持全宽，状态文字可见。

### 恢复与边界

[baseline.json](evidence/baseline.json)与[restored.json](evidence/restored.json)的palette/mode/merged/active及13个根行展开状态一致；临时展开的孙级节点已先收起，再关闭第二笔记本。compact已恢复false，最终data-ui-density不存在（宿主标准模式），未改变窗口尺寸或设置viewport覆盖。notes2保持当前、原两页签保留、底栏显示；无正文/AV编辑、无文档创建或删除、未发送智能体消息；console error为空。临时验收标签已关闭。

实际只验Bug320明暗与两种密度/模式代表组合，不把自动11配色矩阵当作全配色真实视觉。真实拖动/关闭、大量插件、原生客户端、125%和历史门禁仍保留，缺陷回到待验证而非整体关闭。
