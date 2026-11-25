# Savor 常显浮动底栏：实现与验收

2026-11-15，MV-BUG-0026 / MV-BUG-0034，C76 / ADR056 / T40。用户批准的替代约定见[来源](../../sources/20261115_Savor浮动底栏/需求.md)。此前C53整行底栏、119项回归为历史，不作为本轮验收结果。产品3.7.5与v1.0.8草稿保持。

## 实现与状态

原`#status`退出布局流成为24px高/12px圆角/5px横向padding的胶囊，Dock视觉排最后并sticky固定；原节点、宿主事件与原兄弟关系不改。隐藏弹性空白，消息收缩省略，入口不换行、横向滚动且隐藏滚动条。焦点处理只调整status.scrollLeft，不滚正文；菜单保留fixed定位，不使用变换创建新的包含块。消费现有dock语义色，与顶栏强调色隔离。

`createStatusCapsule`是内部布局辅助控制器，随现有shell按帧measure调用，不增加轮询。ResizeObserver跟踪中央区域和status，局部观察节点、隐藏状态、编辑器style变化；无中央区域时回退窗口。中央内容右8px/底14px，最大宽度限于内容可见范围。内容编辑器的底部padding由CSS max(46px,原值)保护，原行内padding不改；宿主更新行内值时重新同步。卸载及编辑器移除时还原主题变量/标记，保留宿主后来写入的padding；支持无toolbar但有status的独立窗口挂载。

状态：完整胶囊 ↔ 宿主fn__none时仅Dock；没有可见Dock时保持隐藏。宿主设置文件不由主题写入。验收通过宿主设置临时切换并还原，未更改笔记。

## 自动测试与命令

运行环境：`NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules`。

- 首轮`node --test --import ./tools/.backup/runtime-init.mjs tools/tests/shell-browser.test.mjs`：10/12（`.cache/status-targeted.txt`）。矩阵在配色过渡动画中断言导致瞬时对比失败，恢复原用例的reducedMotion策略；模拟Dock菜单点击冒泡重复创建菜单，修正夹具回调只处理入口点击，不修改宿主行为。
- `node --test --test-name-pattern='C76' --import ./tools/.backup/runtime-init.mjs tools/tests/shell-browser.test.mjs`：首轮1/3、修正后3/3；追加移除编辑器、实际底部区域和无toolbar生命周期后最终4/4，7551.7ms，见`.cache/status-c76.txt`、`status-c76-v2.txt`、`status-c76-final.txt`。
- 中间完整`node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：121/121，0跳过，154179.6ms，日志`.cache/status-full.txt`。新增生命周期修订后的最终完整结果另记下方，不能以此前121项替代。
- 最终相同完整命令：122/122，fail/cancelled/skipped/todo均0，149992.7ms，日志`.cache/status-full-final.txt`。包含最终生命周期修订与新增回归。
- `node tools/theme-check.mjs`：56文件，dangling/missingOfficial/perThemeMissing/syntax均0。
- `node --check script/status-capsule.js`、`node --check script/shell-layout.js`、`node --check tools/tests/shell-browser.test.mjs`、`node --check tools/ui-audit.mjs`：退出0。
- `git diff --check -- script/shell-layout.js script/status-capsule.js styles/v-dock-main.css tools/tests/shell-browser.test.mjs tools/fixtures/shell.html tools/ui-audit.mjs docs/notes/20261115_Savor浮动底栏 docs/sources/20261115_Savor浮动底栏 docs/notes/defects/index.md docs/artifacts/V1/v1.0.8+20261109 docs/artifacts/spec_index.md docs/sdd/README.md`：通过；新增/未跟踪文件另以PowerShell Select-String检查尾部空白及冲突标记，通过。保留工作区已有改动，未提交或重置。

自动用例覆盖44组配色/明暗/密度及自身表面对比、24px尺寸/12px圆角/8与14px定位、隐藏仅Dock；0/5/20/50两侧入口、窄窗滚动、焦点与原节点身份；fixed子菜单可点击；原padding120px不叠加，更新为12px后补到46px；侧栏、底部100px区域、两种顶栏标记/独立窗口标记、分屏与中央区域缺失回退、编辑器移除及卸载恢复。

## Computer Use 真实观察

地址60414，r=22vya5a，原页签“排版元素”，基线Frost明亮、非融合、1280×720、左右和底部面板关闭、滚动[540,0]。只读DOM测量与原生点击/滚动，未注入样式或合成界面冒充实景。

| 项目 | 实际结果与证据 | 等级 |
|---|---|---|
| 常显胶囊 | 中央区域right1238/bottom720，胶囊right1230/bottom706，高24；内容扩展到窗口底部。字数/背景任务/帮助/Dock可见 | VERIFIED |
| 帮助与Dock | 帮助菜单在胶囊上方完整打开；Dock切换使两侧停靠条none→恢复，胶囊随内容边界调整 | VERIFIED |
| 原生隐藏 | 设置外观hideStatusBar开启，status保留fn__none，仅barDock显示，宽34、高24；隐藏状态下Dock仍切换成功，结束关闭hideStatusBar | VERIFIED |
| 明暗代表 | Frost、Bug320、Note分别明暗截图，底栏文字与图标随自身表面配色 | VERIFIED |
| 融合模式 | 原生hideToolbar开关开启，胶囊仍right1230/bottom706、高24；结束还原关闭 | VERIFIED |
| 左右面板 | Alt+1展开/还原文档树；真实智能体右栏展开后center.right983，胶囊right975，正确避让；结束面板关闭 | VERIFIED |
| 360px窄窗 | 稳定后center[42,318]、胶囊[50,310]宽260，scrollWidth366；横向滚动106px后帮助可点击，Dock始终可见，弹出菜单未裁切 | VERIFIED |
| 恢复 | reset视口并重载回1280×720，Frost明亮、原页签、非融合、面板关闭、Dock显示、完整胶囊；重载曾使滚动变586，原生向上滚46px后核对[540,0]。临时标签页关闭 | VERIFIED |

截图：[Frost明亮](evidence/frost-light.png)、[Frost暗黑](evidence/frost-dark.png)、[Bug320明亮](evidence/bug320-light.png)、[Bug320暗黑](evidence/bug320-dark.png)、[Note明亮](evidence/note-light.png)、[Note暗黑](evidence/note-dark.png)、[隐藏仅Dock](evidence/hidden-dock-only.png)、[帮助菜单](evidence/help-menu.png)、[融合](evidence/merged.png)、[右栏避让](evidence/dock-open.png)、[窄窗帮助](evidence/narrow-help.png)、[最终恢复](evidence/restored-frost-light.png)。

截图使用操作后的后续调用抓取；窗口动画过程中瞬时DOM可能仍为过渡几何，结论以稳定后的复读和图像为准。生命周期最终两处修订不改变视觉规则，移除编辑器与无顶栏路径仅由新增自动用例验证。

## 限制与结论

本轮没有真实大量第三方状态栏插件、底部Dock展开、独立窗口或分屏可用组合的完整实景证据；这些仅有夹具覆盖。未进行长文编辑到末行的真实操作或实测帧耗时，padding保护通过自动/DOM检查，不声称所有编辑器末行验收完成。既有原生插件侧栏入口未执行迁移等功能。

上述未验范围保留，0026/0034不整体关闭。无新增公共API/持久配置、笔记迁移或发布状态提升。
