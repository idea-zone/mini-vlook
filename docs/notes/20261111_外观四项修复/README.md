# 外观四项修复与验收

2026-11-11；本轮已执行范围 VERIFIED，v1.0.8 保持草稿，产品仍 3.7.5。用户批准计划及指定 49717 测试空间为 DECIDED；五张原始截图为 SOURCE。

## 实现与根因

- **MV-BUG-0049**：思源 3.8.10 将文档树改为单 ul 平铺虚拟行，旧 ul:nth-of-type 把所有笔记本归为第一色（OBSERVED）。新控制器按 notebook 身份和 aria-posinset 分配八色，子文档沿用其 notebook key；兼容旧嵌套树，closed-notebook 不参与。监听延迟挂载、行复用、位置变动，卸载还原标记。初始深滚动看不到根行时，只读 lsNotebooks 的已打开笔记本 sort 顺序作为种子；无持久配置。
- **MV-BUG-0020**：当前文档页签保留高度，非当前项缩短 4px 并下移 2px，在居中布局中形成顶部低 4px、底边相同。作用于 #layouts 原生文档页签，排除 readonly 操作栏、数据库及设置页签。3.8.10 缺少 --b3-ui-tab-min-height，补 29px/紧凑25px 回退；首次真实检查仅相差2px的失败不作为验收通过。
- **MV-BUG-0040**：只把真实设置 .config-items 从 raised 色改为 --m-d-bc，分组保留细边框与分隔，未改全局角色。
- **MV-BUG-0026/0034**：状态栏正常布局流、全宽、至少32px，保留独立前景及横向滚动。宿主 fn__none 隐藏仍释放全部高度。实际浏览器基线原本已是完整底栏，本次增强宿主浮动几何下的显示约束，不把浏览器基线视为原生截图问题的复现。

## 自动回归与实际命令

PowerShell 先设置：

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'MV-BUG-0049|tops differ|0039..0042: 22' tools/tests/appearance-browser.test.mjs tools/tests/management-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'host tab geometry|visible status reserves|tops differ' tools/tests/palette-browser.test.mjs tools/tests/shell-browser.test.mjs tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'visible status reserves' tools/tests/shell-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/notebook-colors.js
node tools/theme-check.mjs
git diff --check -- script/notebook-colors.js script/theme-load-by-config.js styles/v-dock-file-tree.css.css styles/v-ui-surfaces.css styles/v-management-surfaces.css styles/v-dock-main.css tools/tests/appearance-browser.test.mjs tools/tests/shell-browser.test.mjs tools/tests/management-browser.test.mjs tools/tests/palette-browser.test.mjs
```

首轮专项3/3；首次完整65/67，失败为旧用例仍要求所有页签等高及新底栏用例读取颜色过渡帧。几何断言改为当前/readonly原高、非当前减4px；底栏用例 reducedMotion=reduce 并等待两帧，保持4.5对比阈值。中间专项2/3后定位剩余过渡问题；底栏最终专项1/1。最终完整 **67/67，0跳过**，见 [最终日志](evidence/regression-final.txt)。语法与 diff 检查通过；theme-check 为56文件、dangling/missingOfficial/perThemeMissing/syntax 全0。历史64项不代替本轮。

新增回归覆盖9个笔记本、八色循环、子文档继承、关闭项排除、行复用、排序、延迟挂载、旧树及卸载恢复、异步种子晚完成不重挂；页签11配色×明暗×两密度×两顶栏模式的顶部差/底边对齐/hover不跳，另验宿主高度token缺失。设置底色和既有控件状态回归通过；底栏11配色×明暗×两密度的全宽/占位/独立前景、360px下50组入口横向滚动和隐藏释放空间通过。

## Computer Use 实际验收

仅使用用户指定 http://127.0.0.1:49717/stage/build/desktop/?r=su4pzxf ，思源3.8.10，已有 notes2 和“全新的开始”。通过真实UI切换页签、展开笔记本、打开设置、切换Bug320/Note及明暗、融合和底栏隐藏开关，没有编辑正文/数据库或新增验收数据。旧55255端口拒绝连接，随后从工作区日志取得49717，与用户随后指定入口一致。

| 场景 | 实际观察与证据 |
|---|---|
| Bug320浅色 | 13笔记本八色循环，第二笔记本展开后子行沿用橙色；当前notes2高29、后台页签高25，top38/42、bottom67。主界面见 [截图](evidence/bug320-light-main.jpg) |
| Bug320设置明暗 | 实际编辑器设置已打开；浅色分组/正文同为rgb(252,249,242)，冷灰大块消失；[浅色](evidence/bug320-light-settings.jpg)、[深色](evidence/bug320-dark-settings.jpg) |
| 融合深色 | 两页签top6/10、bottom35，当前项高4px；[截图](evidence/bug320-dark-fused.jpg) |
| Note明暗 | 主界面和真实设置逐图检查，保持黑白主次和原蓝色强调；[深色](evidence/note-dark-settings.jpg)、[浅色](evidence/note-light-settings.jpg)。浅色首次截图处于开窗动画，重新取稳定帧覆盖后再检查 |
| 底栏开关 | 真实appearance.hideStatusBar启用时fn__none、display:none、height0；随后关闭隐藏，底栏恢复全宽32px并保留可用帮助入口 |
| 窄视口 | 640px时底栏width640/height32/top688，页签底边67；360px时clientWidth360、scrollWidth451、static/height32。640px截图完整可读；360px截图在IAB出现缩放/右侧灰区，保留为几何观察，极窄完整视觉不判通过 |

[深色主界面](evidence/bug320-dark-main.jpg)、[Note浅色主界面](evidence/note-light-main.jpg)、[640px](evidence/bug320-light-narrow.jpg)、[360px限制截图](evidence/bug320-light-360.jpg)。真实工作区未增装大量插件，50组插件拥挤仅夹具已验；真实拖动/关闭及大量插件扩展视觉保留待验证，不把无事件变更或自动通过扩大为这些操作的真实验收。

## 恢复与限制

已恢复 Bug320/light、未融合、notes2 当前项及原两文档页签；第二笔记本恢复展开；关闭设置，底栏保持显示。临时viewport覆盖已reset，回到应用当前734×906；未调整任何原生窗口尺寸。console error为空。成功验收临时页已关闭；失效55255错误页因data URL策略无法绑定关闭，未标记保留，交由临时标签生命周期清理。

[恢复截图](evidence/restored.jpg)。完整实际11配色视觉、原生客户端、125%及历史发布门禁仍未完成。本次不整体关闭0020/0026/0034/0040，不将有限矩阵称为全场景通过；0049本轮已覆盖实现与实际范围通过，扩展仍待验证。
