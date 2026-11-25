# TEST-036 — Note来源与同步幂等

## Basic information

ID TEST-036；Type 功能/边界回归；Priority P1；Execution mode AUTO；Initial status NOT_RUN；Owner Codex。

## Background and test purpose

身份/阴影/全部消费色与源一致；必要缺失失败；连续同步无差异。

## Traceability

v1.0.4 R6 → C17 → T004 → TEST-036 → MV-BUG-0008。

## Preconditions

规格已核对；独立测试页/数据库或对应夹具可用；真实操作前记录当前外观和页面。运行所需元素必须存在且可见，缺失即失败。来源文件只读。

## Test data

参考testing/index.md矩阵；测试内容含标题、列表、引用、Callout、普通表格、代码、键帽、链接、块引用与真实数据库。独立对象记录ID，用户原内容只读。

## Operation steps

| Step | Action | Expected observable result | Evidence to capture |
|---|---|---|---|
| 1 | 记录实际尺寸/模式/配色与前提 | 必需元素可见，无缺前提 | 基线JSON与截图 |
| 2 | 比较三份Note源和当前文件，运行同步两遍及缺失源负向夹具 | 身份/阴影/全部消费色与源一致；必要缺失失败；连续同步无差异 | 输出逐字段/mode来源链、真实文件差异与校验退出码；不得静默保留Fancy |
| 3 | 核对边界/失败与恢复 | 原状态恢复，未执行项不通过 | 恢复记录及失败原因 |

## Expected results / hard assertions

身份/阴影/全部消费色与源一致；必要缺失失败；连续同步无差异。必需项未取到时不能跳过；文字/图标不可见、入口不可达、遮挡/越界为失败。

## Acceptance criteria

全部硬断言满足且证据可审阅；HYBRID的AUTO与CU分别报告，不互相替代。

## Actual results

待执行，不填造事实。

## Test status

NOT_RUN。

## Test evidence

待执行：输出逐字段/mode来源链、真实文件差异与校验退出码；不得静默保留Fancy。执行后链接功能测试活动证据与实际命令。

## Issues and defect cleanup

关联MV-BUG-0008；同一问题重开原编号；不足证据不得关闭。

## Recovery / cleanup

恢复原配色/模式/布局/页面/密度/尺寸；只按记录的精确ID清理独立测试对象。销毁夹具及临时监听器，不复活宿主已删除节点。

## Coverage check

R6/C17已有主要目标、数据、操作、断言、证据与恢复；全部初始NOT_RUN。无AI评审量表需求。
