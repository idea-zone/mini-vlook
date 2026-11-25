# 色号默认回退验证

2026-11-14，0056/C72/ADR052/T36。v1.0.8草稿、产品3.7.5保持；T35完整100项与当时无效保留旧色约定作为历史证据保留。

## 根因与修复（限定范围VERIFIED）

[SOURCE/DECIDED](../../sources/20261114_色号默认回退/需求.md)：无效、清空或删除色号后应恢复初始配色。旧代码非法key直接return false，色号节点被删除时草稿丢弃，均遗留菜单写入的内联色。

离开徽章或失焦后，对无效/空/已移除色号清除原菜单两种色表负责的color、background-color与配置中的颜色CSS变量，交还现有主题CSS默认角色，不把某个固定色号当作默认。不影响其他字体、边框等格式，组合/单code徽章各自恢复原主题默认。无效色号文字原样保留，删除的节点不重建。

beforeinput额外记录选区覆盖的尾号，支持父容器边界选中后整体删除。色号断开但原code仍存在时，按原徽章上下文重新解析幸存组；若整个徽章/块移除则丢弃，不误处理别的徽章。原生仅替换尾号节点时可重绑新的尾号。延后应用、composition、在途revision、失败重试和卸载沿用T35，无新配置/监听器或全页扫描。此修订明确替代T35“无效保留旧色且不写”约定，回退颜色样式会保存到原块。

## 自动验证

实际NODE_PATH为本机codex-primary-runtime/dependencies/node/node_modules。执行命令：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='restore.*default|deleting the entire' tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='regain native palette' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/badge-color-commit.js
node --check script/theme-vlook-plugin.js
node tools/theme-check.mjs
```

[实施前红测0/2](evidence/red.txt)真实复现两类旧色残留；[选择与提交专项9/9](evidence/targeted.txt)，覆盖非法/空/整体删除、编辑期维持旧色、其他格式/徽章隔离、保存中删除等。原T35无效不写与移除跳过断言按本轮要求更新。

[主题矩阵1/1](evidence/matrix.txt)：11配色×明暗×两密度×无效/删除88组，每组同时验证组合徽章和单code徽章，恢复后computed color/background与上色前默认完全相同。[完整103/103](evidence/full.txt)，零失败/跳过。[静态](evidence/static.txt)56文件，dangling/missingOfficial/perThemeMissing/syntax均0；语法和差异检查通过。

## Computer Use

60414真实Frost浅色，首枚ddd的Og手改invalid：编辑中仍为--m-ac-og，离开后原code不再有color/background覆盖，恢复主题默认；[实际默认回退](evidence/real-invalid-default.png)。刷新确认无效原文保留且默认样式已保存。随后改回Og并离开、刷新恢复原色。

独立Bug320编辑夹具先用Gn上色，再通过真实selectText+BackSpace删除整个色号span；删除过程中仍保持绿色，点击离开后组合徽章的内联颜色清空，另一枚不变。[删除后的默认](evidence/demo-deleted-default.png)。夹具不写宿主笔记，仅独立localStorage保存。

[恢复核对](evidence/restore.json)：Frost浅色、页签标题与选中、底栏和测试块去除宿主零宽字符后的HTML均与初始相同；没有改窗口大小/布局/内容偏好，两临时浏览器页关闭。宿主规范化可改变零宽边界及更新时间/历史，不声称字节级恢复或精确滚动恢复。

## 待验证

真实思源整体删除的保存重载、原生输入法/复杂跨块批量删除、尾号替换重绑与多窗口并发仍保留待验。真实无效回退与夹具整体删除证据分开，自动矩阵不当作全实景通过。缺陷状态待验证，整版草稿及历史发布门禁保持。
