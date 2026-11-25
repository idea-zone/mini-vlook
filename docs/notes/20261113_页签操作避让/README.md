# 页签操作区避让验证

2026-11-13，MV-BUG-0020（关联0045），C71/ADR051/T31。v1.0.8保持草稿，产品3.7.5不变。

## 来源与根因

[SOURCE](../../sources/20261113_页签操作避让/需求.md)：用户要求解决多页签时新建/下拉遮挡。OBSERVED：宿主readonly栏margin-left:-8px产生重叠，fn__flex-1和内部弹性空位导致操作区伸展；主题按钮沿用页签实底。真实双分屏操作区原宽约71px/299px。

## 实现及自动验证（限定范围VERIFIED）

主窗口文档页签区可收缩并横向滚动，readonly操作栏独立60px占位，清除负左边距及内部弹性空位。按钮24px、图标16px、间距4px，透明默认底及主题悬停色。两密度操作组高28px；保留文档页签原高低差和整行高度、现有融合顶栏右侧避让。数据库页签、设置和独立窗口不扩大覆盖。无JS、配置或笔记变更。

运行环境NODE_PATH为本机codex-primary-runtime/dependencies/node/node_modules；实际命令：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=C71 tools/tests/management-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='host tab geometry' tools/tests/palette-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node tools/theme-check.mjs
```

- [红测](evidence/red.txt)：0/1，复现操作区遮挡；[专项](evidence/targeted.txt)：1/1。覆盖1280/640/320宽×两密度×两融合模式×0/1/12页签，共72组合及双分屏；验证交叠、命中、滚动和处理器。
- [高度专项](evidence/height.txt)：1/1。首次全量发现旧断言要求操作组等于后台页签20/24px，改为本轮独立28px操作组；后续发现紧凑旧高优先级规则覆盖新高度，补紧凑覆盖后通过。测试宿主fixture使用原生不收缩页签，避免默认flex:1掩盖真实溢出。
- [最终完整回归](evidence/full.txt)：88/88，零失败/跳过；[静态](evidence/static.txt)：56文件，dangling/missingOfficial/perThemeMissing/syntax均0。历史87项证据独立保留。

## Computer Use（60414，实际观察）

仅使用IAB浏览器。实际左5页签、右2页签；Frost明暗均观察。修复后两侧操作区均60px，文档区与按钮区零交叠；两个下拉分别打开且列出对应5/2页签。900×720窄视口下仍为60px，四个按钮中心命中原控件，左下拉可打开。

[修复前](evidence/before.png)、[浅色](evidence/after-light.png)、[左菜单](evidence/left-menu.png)、[右菜单](evidence/right-menu.png)、[暗色](evidence/after-dark.png)、[窄窗口](evidence/narrow-dark.png)、[测量](evidence/after-metrics.json)。

恢复核对：[原状态](evidence/baseline.json)、[恢复状态](evidence/restored.json)、[恢复截图](evidence/restored.png)。Frost浅色、未融合模式、1280×720、页签标题/选中状态及底栏显示恢复，临时浏览器页已关闭。刷新后内部UUID及虚拟渲染可能变化；未记录初始文档滚动位置，不能声明精确滚动恢复。未改Dock持久设置。

## 待验证

真实新建文档未点击，避免创建笔记；自动fixture验证点击处理器及真实命中区域不能替代创建流程。真实拖动/关闭、融合模式视觉、全配色实景和原生窗口仍待验证。0020/0045历史范围不关闭，状态为待验证，不提升发布状态。
