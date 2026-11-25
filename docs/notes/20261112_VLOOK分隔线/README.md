# VLOOK 分隔线收紧

2026-11-12，MV-BUG-0054/C67/ADR047/T27。产品 3.7.5、v1.0.8 草稿保持；已有工作区修改保留。[需求及参考来源](../../sources/20261112_VLOOK分隔线/需求.md)为 SOURCE/DECIDED。

## 根因与实现

OBSERVED/ANALYZED：旧主题只重画内层伪元素，仍保留宿主外层 padding 4px/margin 2px、内层 min-height 1.625em 和 padding-left:100%，并固定 top:13px；造成约 38px 占位。删除旧规则，在最后导入的 vlook-content.css 局部适配 .hr 与 .b3-typography hr，原生节点和处理器不变。

VERIFIED（自动及所见实际范围）：外层上下各 8px margin、0 padding，内层 min-height/padding 归零，实际高度由线宽决定，伪元素 inset:0。Bug320 为 2+16=18px。body 的既有 mini-vlook-mode 选择 Fancy 4px、Geek dashed、Joint 6px/50%、Note 1px、Thinking 渐隐；其余 2px/100%。默认当前 --m-d-fc 的 10% alpha，hover 使用 --a-o-c。没有新增监听器、配置或数据迁移，预览排除 hr.v-column。

## 本轮实际命令

NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=0054 tools/tests/management-browser.test.mjs`：初始红 0/1（30.75px != 2px），最终绿 1/1；[红](evidence/red.txt)、[绿](evidence/targeted.txt)。中途测试将父容器边框盒宽误作可用宽，修正为内容盒宽后通过，未放宽产品宽度要求。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：82/82，0 失败、0 跳过；[完整日志](evidence/full.txt)。这是本轮完整回归，历史 80/81 项等结论独立保留。
- `node tools/theme-check.mjs`：56 文件，dangling/missingOfficial/perThemeMissing/syntax 均 0；[日志](evidence/static.txt)。
- `git diff --check -- styles/v-block-inline-style.css styles/vlook-content.css tools/tests/management-browser.test.mjs docs/notes/defects/index.md`：初次提示旧段删除后的 EOF 空行，清理后复查，最终结果见 evidence/diff.txt。

专项包含 11 配色 × 明暗 × 两密度 × 三种内容间距共 132 组，编辑器、连续线、段落/标题相邻、超级块/引用内线及预览夹具。检查厚度、线形、内容盒宽度、居中、默认 alpha、渐隐、8px margin、0 padding、内层高度、top:0 及横向溢出；末组检查悬停几何不变、操作色及原生节点点击处理器。夹具不等同真实预览验收。

## Computer Use 与恢复

60414 指定空间的真实用户指南“排版元素”，分隔线节点 20210604222430-tctcbzh。VERIFIED/所见：Bug320 明暗、Fancy/Geek/Joint/Thinking/Note 暗色代表场景，分别显示 2/4/2/6/2/1px 与 Joint 293/586px 居中。实际点击仍选中 NodeThematicBreak；鼠标移入时原生块标及 draggable 入口存在，Ctrl+/ 打开原生复制/移动/布局等菜单。[菜单](evidence/native-block-menu.png)。未执行拖放修改笔记。

测试结束恢复 Bug320 明亮、原“排版元素”页签和左右面板、原顶栏布局，1280×720 视口未更改，底栏显示；临时浏览器页已关闭。原滚动数值 1530，在宿主虚拟渲染重新加载后同数值可见内容偏移，最终以原可见内容对齐到 1376；自动标题编号/面包屑与初始帧不同，不宣称逐像素恢复。[初态](evidence/baseline.json)、[恢复状态](evidence/restored.json)、[恢复截图](evidence/restored.png)。无输入、删除或拖拽笔记数据。

待验证：真实阅读预览、真实连续线和嵌套容器、其他配色明暗的完整实景矩阵、实际拖放；这些已有夹具覆盖的部分也不冒充实际观察。0054 保持待验证，发布状态不提升。

![Bug320 明亮分隔线](evidence/bug320-light.png)

![Joint 半宽居中](evidence/joint-dark.png)
