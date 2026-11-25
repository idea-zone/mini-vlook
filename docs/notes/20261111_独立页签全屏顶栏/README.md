# 独立页签全屏顶部修复

20261111，MV-BUG-0036关联0051，C64/ADR044/T24；v1.0.8草稿、3.7.5保持。

[来源](../../sources/20261111_独立页签全屏顶栏/需求.md)为SOURCE。源码因果VERIFIED：desktop-window/body--window对card__main头无条件套用内容背景和content状态，导致fullscreen左侧仍为内容色，右侧toolbar__window保持主题色；原10px上圆角还会留下缺口。

实现VERIFIED：独立窗口内容背景与角色别名限定card__main:not(.fullscreen)直接头；fullscreen恢复toolbar实底/角色并清除圆角，不改C62的caption/WCO预留。退出自动回内容表面，不改页签、按钮节点或复习数据。生成源同步，无配置/API/监听器新增。

实际命令（NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules）：

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='detached review fullscreen' tools/tests/management-browser.test.mjs`：红0/1，独立全屏实际内容252/249/242与toolbar128/100/169不等；evidence/red.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：8/8、0跳过；新增独立窗口11配色明暗两密度×普通→全屏→退出，验证背景/前景角色、与真实toolbar__window样式同底、圆角0；既有0051避让继续，evidence/targeted.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：本轮78/78、0失败/0跳过，evidence/full.txt。历史77项独立。
- `node tools/theme-check.mjs`：56文件四类错误0，evidence/static.txt。
- `node tools/control-style.mjs`：Get-FileHash生成前后一致，幂等通过。
- `git diff --check -- styles/v-dock-main.css styles/v-control-states.css tools/control-style.mjs tools/tests/management-browser.test.mjs`：通过。

CU VERIFIED限定：60343真实浏览器新页签闪卡→全屏，稳定观察紫色实底/白字/上圆角0→退出恢复内容底/深色图标；未复习。首帧截图仍处于异步切换前，已核对真实fullscreen标记并重新观察、覆盖最终截图。清理临时页签和临时浏览器页，恢复明亮、原空内容页、无fullscreen，底栏显示，用户原页未关闭，observations.json。

浏览器没有Electron独立窗口及系统caption；用户截图的精确“移动到新窗口→全屏”原生CU仍未执行，本轮以独立窗口DOM/CSS转换回归验证代码因果。不能把浏览器全屏称为原生移动窗口通过；真实独立窗口/多平台/原生最大化及历史门禁保持待验，0036/0051不整体关闭。

![浏览器全屏，仅辅助验证](evidence/browser-fullscreen.png)
