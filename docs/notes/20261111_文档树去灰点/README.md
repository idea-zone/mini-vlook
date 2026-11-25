# 文档树色线去灰点

2026-11-11，限定范围VERIFIED，MV-BUG-0049。[用户截图](../../sources/20261111_文档树去灰点/用户反馈.png)为SOURCE。根因由源码及红绿回归确认：旧隐藏toggle的::before绘制“•”、visibility:visible、color:#80808042且position:absolute；新版平铺文档树让它落在彩虹竖线上。仅在.sy__file内将这种叶节点伪元素设为content:none/display:none；保留非隐藏分支箭头及其它列表原行为，12px/3px色带不变。

实际PowerShell命令：

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'leaf toggles' tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'MV-BUG-0049' tools/tests/appearance-browser.test.mjs
node tools/theme-check.mjs
git diff --check -- styles/v-dock-file-tree.css.css tools/tests/appearance-browser.test.mjs
```

[修复前0/1](evidence/red.txt)精确失败于content为“•”而非none；[修复后专项3/3、0跳过](evidence/green.txt)，新增用例覆盖明暗×两密度的隐藏叶toggle无绘制、分支SVG仍可见、3px线保留及其它列表标记隔离，原有颜色/虚拟化/连续轨道回归继续通过。theme-check为56文件、四类问题全0；diff检查通过。本轮未重跑完整套件，历史69项不冒充本轮结果。

Computer Use使用指定49717工作区，Bug320明暗：[浅色](evidence/light.jpg)、[深色](evidence/dark.jpg)。实际8个叶节点的::before均content:none/display:none，13个笔记本分支SVG仍显示；橙/黄色线不再有灰点、12px根块和3px线保持。测试仅切换明暗并重载，没有编辑正文/AV、展开节点或操作用户页签。完成后恢复light；palette/mode/merged、当前文档稳定node-id及13根行展开状态与 [baseline.json](evidence/baseline.json) 相同，见 [restored.json](evidence/restored.json)、[恢复截图](evidence/restored.jpg)。未改窗口尺寸/viewport，底栏保留，临时验收标签已关闭。

本轮范围通过；真实其它配色/原生/125%等历史门禁保持，0049回到待验证，不整体关闭。关联v1.0.8 C54/T14、ADR035补充；草稿及3.7.5不变。
