# 手改色号离开后应用验证

2026-11-13，0056/C72/ADR052/T35；v1.0.8草稿与产品3.7.5保持，前轮96项证据独立。

## 根因与实现

[SOURCE](../../sources/20261113_手改色号提交/需求.md)：手动改色号不更新，要求光标离开后才应用。OBSERVED：原SetColorBase仅从菜单入口调用，普通手动输入没有颜色提交路径。

限定范围VERIFIED：beforeinput/input仅跟踪当前有效徽章尾号的编辑，selectionchange/focusout合并检查离开。光标/选区仍在该枚徽章任一成员内不应用；离开后解析合法色号，调用原菜单SetColorBase及块DOM更新API保存内联颜色。无需鼠标坐标扫描/正文MutationObserver。composition期间延后，结束后再判断离开。

复用菜单常规/强调两张色表，识别!及大小写，忽略宿主零宽字符；不改写用户输入的大小写、空白或色号原文。非法/未完成色号保留文字和旧颜色、不发写入；删除/移除目标、普通独立色号及AV不应用。补齐旧零宽相邻遍历对U+2060的处理，不跨普通文本/注释寻找徽章。菜单仍即时应用，并清除待提交的手动草稿以免重复写入。

保存期间继续编辑用revision保留最新草稿，原请求成功不丢后续修改；失败保留待处理项并警告，重新进入后离开可重试，无循环写入。卸载清空草稿/定时器/监听，不启动新提交；已经发出的原生请求不能撤销。新模块不新增公共配置/版本迁移。此行为按用户请求保存徽章内联样式，不能再表述为“完全不写笔记数据”；输入原文不被自动重写。

## 自动验证

实际命令（NODE_PATH指向本机codex-primary-runtime/dependencies/node/node_modules）：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/vlook-selection.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node --check script/badge-color-commit.js
node --check script/theme-vlook-plugin.js
node tools/theme-check.mjs
```

[专项7/7](evidence/targeted.txt)：原选择边界3项及新增手改4项，覆盖编辑期不应用、徽章内部移动、离开后一次应用/保存、正常/强调及大小写/零宽、无效/未变值、独立下标和AV隔离、组合输入、失败重试/卸载、保存中再编辑及目标移除。[完整100/100](evidence/full.txt)，零失败/跳过；[静态](evidence/static.txt)56文件，dangling/missingOfficial/perThemeMissing/syntax均0，语法检查通过。

首次新增专项2/3，一项错误期待bad→Gn有效输入仍不保存；将“未变值”用例移到初始Gn→Gn阶段，保持有效新值应保存的行为后通过。该失败为用例顺序问题，不能当作实施前产品红测。

## Computer Use（真实键盘输入）

独立Bug320夹具：将RD选中输入Gn，[输入中](evidence/editing.png)原样式未变；点击离开后变绿，[离开后](evidence/committed.png)。该夹具保存写独立localStorage，不接宿主API。一次读取localStorage被只读浏览器作用域拒绝，改用DOM和实际外观验证，未绕过限制。

指定60414真实Frost浅色：选中已有首枚ddd徽章的Og，键盘改为Bu。输入期间仍为--m-ac-og/[原色编辑中](evidence/real-editing.png)；点击工具栏离开后应用--m-ac-bu/[蓝色](evidence/real-committed.png)。刷新后Bu及蓝色样式保留，证明实际原生保存链生效。

测试后用相同手动路径改回Og并离开，恢复原--m-ac-og与--m-ac-og-a，再次刷新核对。[恢复截图](evidence/real-restored.png)、[前后记录](evidence/restore.json)：配色/明暗、页签文本及选中、底栏均相同；测试块去除宿主零宽字符后HTML完全相同，其他徽章未编辑。宿主刷新可能调整零宽边界数量，原生更新记录/修改时间随测试写入更新，不宣称字节级笔记恢复。精确滚动位置未记录；没有改变窗口尺寸/Dock或内容设置。两临时IAB页已关闭。

## 待验证

实际输入法/复杂跨块选择、真实并发多窗口、所有配色实景和宿主原生撤销栈尚未观察；自动失败/并发夹具不替代真实网络失败场景。保持缺陷待验证及历史发布门禁，不提升发布状态。
