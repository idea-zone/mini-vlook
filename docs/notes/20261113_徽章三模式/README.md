# 徽章三模式验证

2026-11-13，0056/C72/ADR052/T33，v1.0.8保持草稿、产品3.7.5保持。前轮92项及两模式证据保留，不覆盖。

## 行为与实现（限定范围VERIFIED）

[SOURCE/DECIDED](../../sources/20261113_徽章三模式/需求.md)：三选项always/cursor/item，显示名为始终显示/光标整行显示/光标单个显示。新默认及缺失/无效值回退item；旧cursor及always保持。版本1不变，加载不主动写配置。取消/默认/失败重试/保存锁定/卸载沿用现有生命周期。

单个模式通过CSS相邻选择器把徽章首段em、code、尾段em及色号关联，悬浮整枚徽章可展开对应色号，不新增mousemove监听和几何距离测量。非附近色号仍为原色6px小点。编辑光标或选区涉及徽章时，以独立head样式表排除该色号路径；只检查当前编辑块候选，跨块选区检查涉及块，不给正文加属性/包装节点。紧邻文本边界也可触发，输入法组合期间保持状态，input后重新同步路径。鼠标与键盘可分别展开两枚。

## 命令与结果

NODE_PATH为本机codex-primary-runtime/dependencies/node/node_modules。实际运行：

```powershell
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern=C72 tools/tests/content-settings.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node tools/theme-check.mjs
node --check script/badge-color-visibility.js
node --check script/content-style-config.js
```

[专项7/7](evidence/targeted.txt)，[完整95/95](evidence/full.txt)，零失败/跳过；[静态](evidence/static.txt)56文件，dangling/missingOfficial/perThemeMissing/syntax均0；语法和差异检查通过。11配色×明暗×两密度×三模式共132组，包含默认/悬停及原色保持；多徽章同段、首尾文字、色号、换行、键盘选区/邻接边界、组合输入、原DOM/数据库与普通下标隔离、旧配置取消和新默认保存重载均覆盖。

千枚徽章夹具30次光标切换累计检查31个色号候选。最后专项包含两帧等待的响应中位46.3ms、最大53.9ms（日志原始数值保留）。这是可观察响应时间，不能当作纯函数执行耗时或真实长文无性能影响的保证；完整并行回归中的计时受其他测试负载影响。无全局mousemove/逐帧几何扫描由源码约束检查确认。

## Computer Use

指定60414真实Frost浅色已出现用户徽章：独立code+色号、code+em+色号以及单独em sub。设置显示三个名称，默认item，[设置截图](evidence/settings.png)。仅预览取消，不写真实配置。

真实点击ddd徽章：其Og色号展开至31.39px，另一枚dds/sss徽章的RD保持6px；单独RD普通下标继续完整显示。[真实单个效果](evidence/real-single.png)。本轮没有编辑或新增真实笔记内容。

Bug320浅色同段双徽章夹具：item时第一枚6px、第二枚39.81px，[单个截图](evidence/demo-single.png)；cursor时两枚37.20/39.81px，[整行截图](evidence/demo-row.png)；always在移出正文后仍完整，[常显截图](evidence/demo-always.png)。夹具设置保存仅使用独立localStorage，不写宿主配置。首次夹具菜单未注册contentStyle导致找不到字段，补齐夹具控制器注册后完成三模式检查；真实产品设置入口正常。

[恢复核对](evidence/restore.json)包含真实前后配色、模式、状态栏和页签标题/选中，均保持；临时IAB页已关闭，无viewport或Dock设置变更。点击徽章触发了宿主滚动，尝试Ctrl+Home定位超时，未记录初始精确滚动位置，因此不声明滚动恢复。真实设置未保存。

## 待验证

真实全明暗/配色矩阵、同段多枚的真实笔记样例、原生实际输入法和复杂跨块选择、只读/移动端未实景验证；鼠标逐枚hover与连续稳定性主要由自动测试覆盖，CU实际以点击产生的悬浮及插入光标验证。所有未验范围保持公开待验证，不提升发布状态。
