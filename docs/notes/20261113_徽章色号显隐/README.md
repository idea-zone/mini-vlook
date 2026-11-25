# 徽章色号显隐验证

2026-11-13，MV-BUG-0056（关联0048选择边界/0052数据库隔离），C72/ADR052/T32。v1.0.8草稿与产品3.7.5保持。

## 来源与实现

[SOURCE](../../sources/20261113_徽章色号显隐/需求.md)：用户要求徽章尾随色号默认收为小点，光标附近展开，并可配置。OBSERVED：新版徽章使用相邻em/code组合，em sub为独立可编辑色号；旧CSS常驻文本与底色。检索台账未发现同项，实施前登记0056。

限定范围VERIFIED：badgeColorVisibility允许cursor（默认）/always，版本1不变，缺失/无效值回退cursor。表单沿用即时预览、取消/默认/失败重试、保存锁定、重载与卸载。选择cursor时，未在光标附近的尾号为6×6px原色圆点；鼠标进入编辑段落或插入光标在同段即恢复原尺寸。跨段选区保持所经过段落展开。输入法组合期间保持当前编辑段落展开，结束再同步。

实现只给head增加自有style，selectionchange/focusin/focusout按帧合并计算排除段落ID，composition事件维护稳定状态。不对正文添加属性、class、子节点或修改内容；卸载取消帧、移除监听与style，根配置属性恢复。仅匹配原徽章em code + em sub或em code + em + em sub结构；数据库后代和无徽章的普通上下标不收起，其他徽章外观与原生编辑处理器不改。鼠标规则是所在段落，不做坐标距离检测。

```mermaid
stateDiagram-v2
  折叠小点 --> 完整色号: 鼠标进入段落或编辑光标进入
  完整色号 --> 折叠小点: 鼠标与编辑光标均离开
  折叠小点 --> 始终显示: 设置always
  始终显示 --> 折叠小点: 设置cursor且光标不在附近
```

## 自动验证

实际环境NODE_PATH指向本机codex-primary-runtime/dependencies/node/node_modules。命令：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=C72 tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node tools/theme-check.mjs
node --check script/badge-color-visibility.js
node --check script/content-style.js
node --check script/content-style-config.js
```

[专项4/4](evidence/targeted.txt)：默认/无效/旧配置、预览撤销/恢复默认/失败重试/保存禁用/重载卸载，鼠标/键盘/多段选区/组合输入、正文DOM不变和数据库/普通下标隔离；11配色×明暗×两密度44组合检查原色与显隐尺寸。

[首次3/4](evidence/first.txt)失败因测试对非焦点span调用press导致焦点被测试驱动移开；改为在已有插入光标上通过keyboard发送方向键，产品逻辑无对应修改。此结果不是实施前红测，未声称先红后绿。

[最终完整92/92](evidence/full.txt)，零失败/跳过；theme-check为56文件，dangling/missingOfficial/perThemeMissing/syntax均0；三项node --check返回0。历史88项独立保留。

## Computer Use与恢复

60414真实Frost浅色内容设置：新选项存在、默认随光标显隐，选始终显示后取消恢复cursor；[真实设置截图](evidence/settings-always.png)。初次重载时按钮尚未挂载导致一次定位超时，刷新状态后正常打开，未重复执行保存。

实际打开文档没有同类徽章，因此不将该页面当作徽章实景通过。独立tools/fixtures/badge-colors.html加载生产主题与控制器，无宿主API写入；通过Computer Use检查Bug320浅色[折叠小点](evidence/dot.png)与[展开](evidence/expanded.png)，6px→37.2px；实际输入X得到RDX，Backspace恢复RD，移出光标后再次6px。鼠标hover路径由自动化补验，夹具截图并非用户原笔记截图。

[恢复记录](evidence/restore.json)：配色Frost浅色、body类、底栏显示、页签文本与选中状态逐项保持，未保存内容配置或修改笔记。临时两个IAB页已关闭。重载前未记录文档滚动位置，不声明精确滚动恢复。

## 待验证

用户真实徽章及所有原生富文本结构、真实输入法/跨段复杂选区、只读预览与移动端尚未观察；44组合为自动夹具而非44套实景。缺陷保持待验证，历史发布门禁保持，不提升发布状态。
