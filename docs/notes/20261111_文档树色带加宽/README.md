# 文档树色带加宽

2026-11-11；本轮覆盖范围VERIFIED，MV-BUG-0049。[用户反馈](../../sources/20261111_文档树色带加宽/用户反馈.png)为SOURCE：线条和块太窄。本轮实施取值：根块从8px加至12px，细线从1px加至3px；同时调整根块两层gradient的绘制宽度。轨道横坐标、行高、图标文字位置、八色编号/继承与宿主层级缩进保持。

## 自动验证

实际PowerShell命令：

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'continuous track' tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'MV-BUG-0049' tools/tests/appearance-browser.test.mjs
node tools/theme-check.mjs
git diff --check -- styles/v-dock-file-tree.css.css tools/tests/appearance-browser.test.mjs
```

宽度断言改为[12,3,3]后，[修复前0/1](evidence/red.txt)精确捕获旧[8,1,1]。修复后 [专项2/2，0跳过](evidence/green.txt)，覆盖11配色明暗两密度的循环/继承、虚拟行复用和排序、卸载，以及明暗根/子/孙共轨、宽度、连续性和深度缩进。theme-check：56文件，dangling/missingOfficial/perThemeMissing/syntax均0；diff检查通过。范围仅CSS宽度及原有测试期望更新，本次未重跑完整套件；前轮69/69是历史验证，不作为本轮全量结果。

## Computer Use与恢复

在指定49717工作区实际查看Bug320明暗树：根块12px、子行3px，所有轨道x42；文字根x96、子x120，保留24px层级差。粗块止于x54，展开箭头仍可见，pointer-events:none保留；图标与文字不移动。见 [浅色](evidence/light.jpg)、[深色](evidence/dark.jpg)。未点击文档/展开或其它编辑入口。

基线为Bug320/light、未融合，第三笔记本展开，当前为两个同名文档中的前一个（稳定node-id见baseline）。模式测试后还原light，palette/mode/merged、13根行展开状态及activeDoc与 [baseline.json](evidence/baseline.json) 一致，见 [restored.json](evidence/restored.json) 和 [恢复截图](evidence/restored.jpg)。未改变窗口尺寸/viewport，无正文/AV写入，无新增关闭用户页签；临时浏览器标签已关闭，底栏显示。

范围：实际仅Bug320明暗代表；真实全配色、原生客户端、125%等历史门禁继续。0049回到待验证，本次加宽范围通过，不整体关闭。
