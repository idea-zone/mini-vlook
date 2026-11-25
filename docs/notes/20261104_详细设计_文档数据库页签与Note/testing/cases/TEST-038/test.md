# TEST-038 — 实际界面矩阵

## Basic information

ID TEST-038；Type 功能/边界回归；Priority P1；Execution mode HYBRID；Initial status NOT_RUN；Owner Codex。

## Background and test purpose

11套×明暗基础矩阵，四代表配色的真实尺寸/缩放边界；缺前提失败。

## Traceability

v1.0.4 R1..R7 → C19 → T006 → TEST-038 → MV-BUG-0008/0020/0023/0031..33。

## Preconditions

规格已核对；独立测试页/数据库或对应夹具可用；真实操作前记录当前外观和页面。运行所需元素必须存在且可见，缺失即失败。来源文件只读。

## Test data

参考testing/index.md矩阵；测试内容含标题、列表、引用、Callout、普通表格、代码、键帽、链接、块引用与真实数据库。独立对象记录ID，用户原内容只读。

## Operation steps

| Step | Action | Expected observable result | Evidence to capture |
|---|---|---|---|
| 1 | 记录实际尺寸/模式/配色与前提 | 必需元素可见，无缺前提 | 基线JSON与截图 |
| 2 | IAB基础1280×720/100%逐套检查主界面/菜单/真实设置/标题操作/数据库/内容；Note/Thinking/Bug320/Owl补边界 | 11套×明暗基础矩阵，四代表配色的真实尺寸/缩放边界；缺前提失败 | 每次记录实际innerWidth/innerHeight/缩放与截图，不将DPR1.25等同125%应用缩放 |
| 3 | 核对边界/失败与恢复 | 原状态恢复，未执行项不通过 | 恢复记录及失败原因 |

## Expected results / hard assertions

11套×明暗基础矩阵，四代表配色的真实尺寸/缩放边界；缺前提失败。必需项未取到时不能跳过；文字/图标不可见、入口不可达、遮挡/越界为失败。

## Acceptance criteria

全部硬断言满足且证据可审阅；HYBRID的AUTO与CU分别报告，不互相替代。

## Actual results

待执行，不填造事实。

## Test status

NOT_RUN。

## Test evidence

待执行：每次记录实际innerWidth/innerHeight/缩放与截图，不将DPR1.25等同125%应用缩放。执行后链接功能测试活动证据与实际命令。

## Issues and defect cleanup

关联MV-BUG-0008/0020/0023/0031..33；同一问题重开原编号；不足证据不得关闭。

## Recovery / cleanup

恢复原配色/模式/布局/页面/密度/尺寸；只按记录的精确ID清理独立测试对象。销毁夹具及临时监听器，不复活宿主已删除节点。

## Coverage check

R1..R7/C19已有主要目标、数据、操作、断言、证据与恢复；全部初始NOT_RUN。无AI评审量表需求。
