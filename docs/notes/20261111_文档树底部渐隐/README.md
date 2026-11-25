# 文档树底部延伸与渐隐

2026-11-11；本轮覆盖范围VERIFIED，MV-BUG-0049。用户截图为SOURCE，选择“1+2”组合（延伸到底部且渐隐）为DECIDED，原输入见 [来源](../../sources/20261111_文档树底部渐隐/需求.md)。本次完成可供用户查看的组合效果，不把用户选择方案当作最终观感验收。

## 实现

原色带仅按行伪元素绘制，末行之后立即停止。notebook-colors在现有refresh中将实际.file-tree__items > ul[role=tree]标记为最后一个已着色行的颜色，复用原originals映射和active清理。CSS只在该标记存在时令滚动容器成为纵向flex、列表flex:1 0 auto；列表::after以3px宽、flex:1 0 0填满剩余空白，最后32px从同色渐隐到透明，pointer-events:none。

不测量/写入像素高度，不新增ResizeObserver或窗口监听；CSS随窗口剩余空间自动适应。真实长内容与虚拟bottom spacer优先占用空间，延伸段自动为0，不伪造额外滚动内容；置顶和关闭笔记本区不参与。换末行/排序时同步颜色，空列表/移除面板/销毁时恢复标记，伪元素与flex适配一起消失。旧嵌套树颜色行为保留，延伸只适配当前已验证的.file-tree__items结构。

## 自动验证与实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'final notebook rail' tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/notebook-colors.js
node tools/theme-check.mjs
git diff --check -- script/notebook-colors.js styles/v-dock-file-tree.css.css tools/tests/appearance-browser.test.mjs
```

[红例0/1](evidence/red.txt)精确失败于末尾列表没有颜色标记；[绿例1/1](evidence/green.txt)通过。新增用例覆盖11配色×明暗×两密度、尾色及3px渐隐背景、无额外滚动、面板增高100px时尾线同步增加100px、排序更新、虚拟1000px占位使尾高0、移除占位恢复、空列表/销毁清理与关闭区隔离。

最终完整 [72/72，0跳过](evidence/regression-final.txt)。node语法及diff检查通过；theme-check为56文件，dangling/missingOfficial/perThemeMissing/syntax全0。此前69项及专项2/3/4是历史，不代替本轮72项。

## Computer Use与恢复

指定49717工作区，思源3.8.10，本轮实际基线已是Aurora/light、未融合，第一和最后笔记本展开，当前文档node-id为20261111095120-zbpbu1a；重新读取基线，不沿用上一轮Bug320假设。实际最后source/target之后空白得到同色3px延伸，见 [浅色](evidence/light.jpg)、[深色](evidence/dark.jpg)。

实际滚动容器top74/bottom688、clientHeight=scrollHeight=614；末行bottom555，行间1px后尾线高132px，最后32px渐隐，颜色标记5（继承最后笔记本）。不存在额外垂直滚动。深色切换后第一次默认3s等待遇到theme按钮重挂，按真实DOM/AX刷新确认mini-vlook与Aurora深色已加载后继续，console error为空，不把等待超时算作通过证据。

仅切换明暗及重载，没有展开/折叠、改用户页签或编辑正文/AV；未调整窗口尺寸或viewport。测试结束palette/mode/merged、当前稳定文档node-id、13根行展开及treeScroll与 [baseline.json](evidence/baseline.json) 完全相同，见 [restored.json](evidence/restored.json)、[恢复图](evidence/restored.jpg)。底栏显示，临时验收标签已关闭。

范围：实际仅当前Aurora明暗，11配色/虚拟化/高度变化为自动验证；真实其它配色、极窄、原生、125%等历史门禁保留。0049回到待验证，本次组合范围通过，不整体关闭。关联v1.0.8 C57/ADR037/T16；草稿及3.7.5不变。
