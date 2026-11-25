# 数据库操作与条目表面

20261111，MV-BUG-0032关联0036，新增MV-BUG-0052；C65/ADR045/T25，v1.0.8草稿和3.7.5保持。

[来源](../../sources/20261111_数据库按钮与条目/需求.md)为SOURCE。真实DOM/源码VERIFIED：表头内block__icons和详情protyle-db-row的导航/字段行误消费panel冷白底及状态。局部表头操作改为av-header同底，更多/添加保留1px细边；详情导航content底/细分隔，字段行透明+分隔/hover，输入框轻content-raised底和2px焦点；生成源中的状态角色同时映射content。标签语义色、选中单元格/网格/冻结/编辑等旧行为不覆盖。

额外发现0052（VERIFIED）：旧CodeLabelParse初次查询span，按innerHTML把AV容器内#iconLine/#iconOpen误识别微章，给av__primary-container加custom-codelabel-wz，原生打开按钮失去正常布局。实际textContent仍为native-notes-one；没有向真实字段输入或提交新值。解析候选现排除.closest('.av')，保留原生节点/处理器与普通正文微章；重载后原生打开按钮可用、主键值仍one/two。

实际命令，NODE_PATH=C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules：

- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=0052 tools/tests/management-browser.test.mjs`：先因夹具缺siyuan.config失败，补宿主配置后红0/1（AV结构被改），修复后1/1；evidence/badge-red.txt及badge-green.txt。负例保留原生按钮身份与正常正文微章正例。
- `node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern='database actions' tools/tests/management-browser.test.mjs`：表面红0/1，panel冷白与AV表头底不等；evidence/surface-red.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/management-browser.test.mjs`：10/10、0跳过；11配色明暗两密度表头同底、详情背景/角色及夹具字段输入/焦点/禁用/hover几何，evidence/targeted.txt。
- `node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs`：最终80/80、0失败/0跳过，evidence/full.txt；历史78项独立。
- `node tools/theme-check.mjs`：56文件四类错误0，evidence/static.txt。
- `node tools/control-style.mjs`：Get-FileHash前后一致，生成幂等通过。
- `git diff --check -- script/vlook13/codelabel-parse.js styles/v-management-surfaces.css styles/v-control-states.css tools/control-style.mjs tools/tests/management-browser.test.mjs`：通过，已有文件LF/CRLF提示非检查错误。

CU VERIFIED：60343搜索并打开native-notes，使用修复后原生av-row-open实际进入native-notes-one详情；Bug320明暗检查表头更多操作及菜单、详情导航/字段/输入框、主键原值和AV内徽章标记0。截图中取同名的另一native-notes受控文档，字段还包含Projects/Options，并非假冒完全相同数据。水平滚动显示实际更多按钮，添加按钮部分受窄分屏滚动范围裁切，未执行真实添加字段。未复习/创建/删除/绑定或向真实字段输入新值。恢复明亮及关闭本轮新增native-notes重复页签和条目页，原有native-notes/用户指南保留、底栏显示，临时浏览器页关闭；初始活动页ID因启动尚未挂载未知，不称精确还原所有侧栏/滚动，observations.json。

真实其它配色/密度、所有字段类型、冻结/拖动/新增字段及原生窗口仍待验；0032/0036及0052保持待验证，历史发布门禁不整体关闭。

![浅色](evidence/light.png)

![暗色](evidence/dark.png)
