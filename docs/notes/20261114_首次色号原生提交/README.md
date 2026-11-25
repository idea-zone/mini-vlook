# 首次色号与原生删除续修

2026-11-14，MV-BUG-0056，关联0048/C73；C74/ADR054/T38。历史108项与本轮结果分开，v1.0.8保持草稿、产品版本3.7.5。

## 来源与发现

[SOURCE用户反馈](../../sources/20261114_首次色号原生提交/需求.md)。OBSERVED：旧提交控制器依赖输入时光标对应的色号节点；思源异步转换Markdown、原生键盘处理吞掉冒泡事件或重建内联节点时不能稳定取得该节点。

ANALYZED→VERIFIED：捕获阶段记录用户编辑块内分组基线，用局部编辑根观察器等待转换后的真实节点；离开组后比较声明色号，首次新增调用现有改色映射，删除调用默认回退。DOM身份、等长序号及唯一文本辅助匹配，保留修订号与菜单操作防覆盖。仅监听有用户编辑会话的根，不在加载时扫描并改写笔记。

原生转换等待会话保留5秒，未离开的待提交徽章及保存失败不因等待过期而丢失。成功提交后结束会话，下一次编辑重新取基线；避免后续宿主/远程替换被当作新的手动改色。卸载移除监听、观察器与定时器。

## 实际自动验证

设置NODE_PATH为C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules。

- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-selection.test.mjs`：初轮兼容10/10，加入原生时序用例后13/13；日志`.cache/badge-native-targeted.txt`。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：首轮110/111，默认回退矩阵发现提交后会话把无用户事件的后续替换再次上色；已结束成功提交会话修复此干扰，不把该轮记录为通过。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/content-settings.test.mjs tools/tests/vlook-selection.test.mjs`：修正后36/36，日志`.cache/badge-native-combined.txt`。
- 新增暂停超过5秒仍离开提交、成功提交后宿主替换不改色两例；最终完整回归113/113、无跳过，日志`.cache/badge-native-full-final.txt`（229693.8ms）。
- `node tools/theme-check.mjs`：files=56，dangling/missingOfficial/perThemeMissing/syntax均0；`node --check script/badge-color-commit.js`、`node --check script/theme-vlook-plugin.js`通过。最终三文件语法检查通过，静态日志`.cache/badge-native-static-final.txt`；差异检查另在本报告末尾记录。

## Computer Use 实际证据

60414真实native-notes，Frost浅色、双分屏、原浏览器窄视口。通过真实选择、输入、退格及点击操作；DOM仅只读检查，未用脚本注入事件或节点。

- 初次批量typeText整串只产生部分Markdown转换，并非合法徽章节点；此尝试不算完整语法验收。恢复文字后，实际粘贴HTML首次产生em/code＋em/sub节点，rd生效；色号直接删除恢复无颜色覆盖。
- 最终脚本重载后，从普通文本逐段真实输入星号、反引号、内容、闭合符及`_~rd~_`，形成完整徽章，首次即得到`--m-ac-rd`/`--m-ac-rd-a`内联色，无二次编辑。[完整首次输入截图](evidence/final-complete-markdown.png)。
- 选中rd、原生Backspace删除并点击其他段落，保留em/code主体，颜色覆盖被清除、恢复主题默认。[删除回退截图](evidence/final-deleted-default.png)。两张截图为窄视口实际现场，未扩大视口制造验收。
- 测试段落20261114103503-n2v57qm恢复为ddd（宿主零宽字符保留），临时浏览器页关闭，Frost浅色及原分屏未改，状态栏display:flex。[恢复截图](evidence/restored.png)。首次改写前未单独保存该段内联格式基线，故不声称字节级/原行内格式完全还原；页面滚动位置未精确恢复，公开待验证。

未本轮实测深色、全部配色实景、系统输入法、原生撤销重做与延迟超过5秒的首次转换；自动矩阵不能代替这些真实验收。缺陷保持待验证，不关闭整体历史范围。

最终差异验证：`git diff --check -- script/theme-vlook-plugin.js script/badge-color-commit.js tools/tests/vlook-selection.test.mjs docs/artifacts/spec_index.md docs/sdd/README.md docs/artifacts/V1/v1.0.8+20261109 docs/notes/defects/index.md docs/notes/20261114_首次色号原生提交 docs/sources/20261114_首次色号原生提交`退出0；另对本轮新增脚本/测试/文档进行Python尾空白与冲突标记检查，通过（避免Git未跟踪文件被遗漏）。
