# 徽章连续边界验证

2026-11-14，0048关联0056/C73/ADR053/T37，v1.0.8草稿及产品3.7.5保持。前轮103项及0048早期证据独立保留。

## 根因与实现（限定范围VERIFIED）

[SOURCE/DECIDED](../../sources/20261114_徽章连续边界/需求.md)：八种连续结构、可见字符/空白截断。60414 OBSERVED：code和普通em之间有“普通文本”Text节点，原CSS兄弟+仍匹配；旧显隐previousElementSibling同样忽略Text，与菜单原getSibling形成两套边界。

新增纯分组解析器读取childNodes，仅跳过空Text及U+200B/200C/200D/2060/FEFF；其他Text、注释、元素均形成边界。精确识别em、em code、em sub（类型顺序无关，em及em code兼容原有text元数据标记），从左到右消费可选head/code/tail/color，每枚一个code，成员不重用。反斜线字面语法及带其他专用类型的控件不参与普通徽章分组，AV排除。普通徽章菜单选区改用共用解析器，色号提交/删除通过该选区路径复用；专用控件继续原解析。

移除旧普通徽章组合CSS的兄弟+绘制，保留独立code基础及专用控件规则。新控制器缓存每个已渲染编辑片段的组，只对文本/结构/data-type等相关变更按帧重算受影响片段。一个body观察器忽略head和无关属性，root增删时发现新片段；不加笔记属性、class、包装节点或改写用户显式行内色。初次/结构更新聚合相同布局为共享@scope模板；不支持@scope时回退完整路径规则，功能回退已测。选择状态用第二张小head样式表及独立折叠layer恢复受控几何属性，避免每次光标移动重建千枚角色模板。三显隐、深caret、composition保持、离开改色及无效/删除回退均保留；卸载清理两样式、观察器、事件及帧。

部分历史内联色本来就已保存；本轮不清理或改写它们。实际“错误的渲染效果”行的DOM为code＋em，与另一行em＋code不同，不根据文字标签反转类型或迁移笔记。

## 实际命令与结果

环境NODE_PATH使用codex-primary-runtime/dependencies/node/node_modules：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='C73|MV-BUG-0048' tools/tests/content-settings.test.mjs tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='color-code caret' tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/badge-groups.js
node --check script/badge-color-visibility.js
node --check script/theme-vlook-plugin.js
node tools/theme-check.mjs
```

[边界专项8/8](evidence/targeted.txt)：八种语法、普通文本/空格/Tab/NBSP/全角/换行/注释/BR边界、零宽/类型顺序、连续核心唯一归属；截图反例外观、分隔增删响应、正文DOM不变、11配色×明暗×两密度×八结构352组合的代码背景/圆角与普通斜体隔离；@scope功能回退和千枚局部解析也覆盖。[caret补充1/1](evidence/caret.txt)保留深色插入光标。[最终完整108/108](evidence/full.txt)，零失败/跳过；[静态](evidence/static.txt)56文件，dangling/missingOfficial/perThemeMissing/syntax均0，三项语法及差异检查通过。

本轮未做实施前产品红测。开发回归发现：无ID根路径被重复html前缀导致折叠规则不匹配，已修；旧测试在MutationObserver处理前取默认值，补帧同步后仍保留全部断言；展开使用all:revert-layer错误重置caret，改为仅恢复折叠控制的几何属性。初次完整曾108通过，但真实CU发现组合code的生成选择器低于base specificity，补span/data-type优先级并增强代码背景及左右圆角断言，随后重新执行最终108项。

千枚分离段落：开发版逐片段插规则首次约9.9s，改共享模板和批量解析；最终专项初次773.8ms、单块32.4ms，仅扫描scope500一次；完整并行回归初次803.6ms、单块20.4ms，均包含两帧等待。C72三十次光标切换完整回归中位83.3ms、最大1124.9ms（含首次加载/布局及其他测试负载），不能据此承诺所有实际长文零开销。只重算DOM分组的相关块；结构变更后会合并缓存选择器生成共享样式，非声称CSS文本永远只触及单块。旧浏览器回退性能未单独基准。

## Computer Use（60414，未编辑正文）

Frost浅色实际确认：组合徽章code为正文对比底、相邻首尾圆角衔接，普通文本后的独立code仍为独立浅底全圆角；“正常斜体”computed background透明并保持普通斜体。[真实反例修复](evidence/real-boundaries-light.png)。在正常斜体右键菜单未发现徽章改色入口；原生菜单正例操作/改色仍主要由自动回归保证，本轮未在笔记中执行改色。

[合法结构浅色](evidence/real-shapes-light.png)、[暗色](evidence/real-shapes-dark.png)实际查看。初次暗色截屏尚未完成主题CSS加载，核对data-theme-mode并再次截图，旧浅图已被真正暗图替换。现存原笔记“独立code＋色号”样例的真实色号已被用户移除，实际只能观察到该code的既有内联色；该有色号形态由自动矩阵覆盖，不冒充实景八项齐全。

[恢复核对](evidence/restore.json)：Frost/light、页签文本/选中及底栏与初始一致，无笔记编辑、配置保存、窗口尺寸/布局变化，临时浏览器页关闭。点击样例使宿主滚动，未记录初始精确滚动，不声称滚动位置恢复。

## 待验证

真实缺失的独立code＋尾号样例、全部配色实景、普通徽章与所有专用控件复杂混排、原生撤销/输入法/只读阅读预览和旧浏览器性能保留待验。功能矩阵和夹具性能不当作全实景验收，0048/0056不整体关闭，整版草稿不提升。
