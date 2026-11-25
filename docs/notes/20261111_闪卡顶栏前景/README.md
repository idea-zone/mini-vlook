# 闪卡顶部前景修复

20261111，MV-BUG-0036关联0020，C61/ADR041/T21；v1.0.8保持草稿、产品3.7.5。

SOURCE见[反馈](../../sources/20261111_闪卡顶栏前景/需求.md)。源码与真实因果VERIFIED：card__main直接block__icons使用主题色80%透明背景，却继承panel深色前景。Bug320 light实际标题/图标rgb(31,28,35)，背景rgba(128,100,169,.8)。

实现VERIFIED：直接闪卡头背景消费toolbar-idle-bg（实底），通用控件别名消费toolbar状态角色，Bug320按既有白字政策使用白色标题/图标/焦点。独立desktop-window/body--window保留原内容底和content状态角色；不覆盖复习卡内容、计数语义色和弹出筛选菜单，不改原生操作/复习数据。生成源tools/control-style.mjs同步；同时补上上一轮设置导航content映射的生成源遗漏，生成后与当前CSS保持一致。

实际验证命令（NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules）：

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='flashcard header' tools/tests/management-browser.test.mjs`：修复前0/1，黑色实际与白色角色不等，evidence/red.txt。
- 首次修复后专项因浏览器RGB小数序列化与整数舍入差异失败；测试改为通道差<1，产品未为此改色。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：最终5/5、0跳过；11配色×明暗×两密度的idle/hover/selected/pressed/focus及SVG继承、独立窗口角色，evidence/targeted.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：本轮75/75，0失败/0跳过，evidence/full.txt。历史74项独立。
- `node tools/theme-check.mjs`：56文件，四类错误均0，evidence/static.txt。
- `node tools/control-style.mjs`：重新生成前后Get-FileHash相同，生成幂等通过，设置导航映射没有丢失。
- `git diff --check -- styles/v-dock-main.css styles/v-control-states.css tools/control-style.mjs tools/tests/management-browser.test.mjs`：通过。

真实CU VERIFIED：49717 Bug320明暗空态闪卡标题/筛选/全屏/打开图标白色可见，浅色键盘focus白色2px描边，打开真实筛选菜单其文字仍为菜单前景，未改变筛选或执行复习。首次修复后截图捕获到打开动画前主页面，已重观察稳定闪卡并覆盖light.png，不计过渡帧为验收。原明亮、页面ID/body模式及闪卡关闭恢复，底栏显示，临时页关闭；observations.json。

真实其它配色/有任务计数/独立窗口/窄窗口未验，不将夹具替代CU，0036及历史门禁保持待验证。既有指定白字政策仅记录其应用，不声称所有浅色白字达到4.5对比。

![浅色](evidence/light.png)

![暗色](evidence/dark.png)
