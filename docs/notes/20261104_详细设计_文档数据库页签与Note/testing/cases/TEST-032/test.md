# TEST-032 — 数据库细网格与编辑

## Basic information

ID TEST-032；Type 功能/边界回归；Priority P1；Execution mode HYBRID；Initial status NOT_RUN；Owner Codex。

## Background and test purpose

table为1px低对比实线；选择/编辑可辨、冻结列底色不透且其他视图不污染。

## Traceability

v1.0.4 R2 → C12 → T002 → TEST-032 → MV-BUG-0032。

## Preconditions

规格已核对；独立测试页/数据库或对应夹具可用；真实操作前记录当前外观和页面。运行所需元素必须存在且可见，缺失即失败。来源文件只读。

## Test data

参考testing/index.md矩阵；测试内容含标题、列表、引用、Callout、普通表格、代码、键帽、链接、块引用与真实数据库。独立对象记录ID，用户原内容只读。

## Operation steps

| Step | Action | Expected observable result | Evidence to capture |
|---|---|---|---|
| 1 | 记录实际尺寸/模式/配色与前提 | 必需元素可见，无缺前提 | 基线JSON与截图 |
| 2 | 独立数据库中选择、编辑测试单元格，冻结列并拖宽；切换看板/画廊或受控夹具 | table为1px低对比实线；选择/编辑可辨、冻结列底色不透且其他视图不污染 | 记录cell边框样式/宽度、selected/active背景、冻结/拖动后截图；属性标签仍有色 |
| 3 | 核对边界/失败与恢复 | 原状态恢复，未执行项不通过 | 恢复记录及失败原因 |

## Expected results / hard assertions

table为1px低对比实线；选择/编辑可辨、冻结列底色不透且其他视图不污染。必需项未取到时不能跳过；文字/图标不可见、入口不可达、遮挡/越界为失败。

## Acceptance criteria

全部硬断言满足且证据可审阅；HYBRID的AUTO与CU分别报告，不互相替代。

## Actual results

待执行，不填造事实。

## Test status

NOT_RUN。

## Test evidence

待执行：记录cell边框样式/宽度、selected/active背景、冻结/拖动后截图；属性标签仍有色。执行后链接功能测试活动证据与实际命令。

## Issues and defect cleanup

关联MV-BUG-0032；同一问题重开原编号；不足证据不得关闭。

## Recovery / cleanup

恢复原配色/模式/布局/页面/密度/尺寸；只按记录的精确ID清理独立测试对象。销毁夹具及临时监听器，不复活宿主已删除节点。

## Coverage check

R2/C12已有主要目标、数据、操作、断言、证据与恢复；全部初始NOT_RUN。无AI评审量表需求。
