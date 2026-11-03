# Design — mini-vlook 主题修复与配色更新（v1.0.0+20261103）

> 状态：草稿（随实现演进，稳定项晋升顶层 Spec） | 责任人：bug320（Agent 执行） | 评审日期：未评审 | 来源引用：proposal.md；勘察 notes（P1-P6）；contracts/variables-chain.md；adrs/001-004 | 适用范围：styles/、script/、tools/、theme.json

## 总体架构

保持现有三层变量链与动态切换架构不变，只做「补洞 + 换值 + 补契约校验」：

```mermaid
flowchart TD
    subgraph 修复层
        F1[P1 配置链<br>api.js / theme-load-by-config.js]
        F2[P2/P3 变量链补洞<br>10+1 个 vlook-30 文件]
        F3[P4 官方缺失 --b3-*<br>theme-conifg + -dk]
    end
    subgraph 同步层
        S1[tools/palette-sync.mjs<br>旧→新映射表]
        S2[released light/dark<br>+ 定制构建源]
        S1 --> S2
    end
    subgraph 验证层
        V1[tools/theme-check.mjs<br>三层覆盖静态校验]
        V2[CDP computed-style 断言<br>+ 变量探针 + 截图]
    end
    S1 -->|颜色值| F2
    F2 --> V1
    F3 --> V1
    F1 --> V2
    V1 --> V2
```

### 架构选型与理由

- 选「值级同步 + 结构保留」而非「整体重写配色文件」：vlook-30 文件承载思源适配（data-theme-mode 作用域、思源选择器），整体重写会破坏适配并引入不可控回归；同步只动颜色值（ADR-001）。
- 选「theme-conifg 层集中补充官方变量」而非「逐主题覆盖」：--b3-* 是思源消费的稳定接口，经 --m- 链取值即可让 11 套配色自动适配，仅无既有 --m- 对应的变量才落逐主题（ADR-002）。
- 选「CDP + computed-style 断言」而非纯截图视觉验证：本会话模型无图像输入，且 computed-style 对「声明失效/变量未解析」的判定是确定性的（ADR-004）。

## 变量链契约（摘要）

契约正文见 `contracts/variables-chain.md`：闭包性质三层覆盖（vlook-30 ⊇ my-config 消费集；my-config ⊇ theme-conifg 消费集；theme-conifg ⊇ 官方 --b3-* 集），配合 tools/theme-check.mjs 机器校验。

### 旧 → 新映射表（配色同步依据，已实现验证 [修订 20261103]）

| 旧体系（vlook-30/my-config 消费） | 新体系（2026.10.1） | 说明 |
|---|---|---|
| `--ac-t1..t2` 及 24 强调色系（-a/-fd/-fd-bd/-tt/-lg/-dk） | 同名保留 | 值锚点验证 ✓ |
| `--pn-c(-a)(-lg/-dk)` | 同名保留 | ✓ |
| `--code-bg/-t(-lg/-dk)`、`--bq-bg(-lg/-dk)`、`--toc-h-num-c(-lg/-dk)`、`--img-bd-invert(-lg/-dk)`、`--std-code-sd(-lg/-dk)`、`--d-bi(-lg/-dk)`、`--h-bg-start/-end(-lg/-dk)` | 同名保留 | ✓ |
| `--d-bc(-lg/-dk)`（页面背景） | **`--db(-lg/-dk)`** | 已实现（SYNC_MAP + 引用翻译） |
| `--d-fc(-lg/-dk)`（前景） | **`--df(-lg/-dk)`** | 已实现 |
| `--d-fc-a(-lg/-dk)` | **`--df-a(-lg/-dk)`** | 已实现 |
| `--kbd-bg(-lg/-dk)` | 同名（值变 gradient） | 已同步 |
| `--kbd-sd/-reflect(-lg/-dk)` | 新体系无（有 `--btn-reflect`，语义不同） | 保留补洞中性值 |
| `--h-box-shadow(-lg/-dk)`、`--tbl-td-bg/-h-bd(-lg/-dk)` | 新体系无 | 保留补洞值（accent 派生/中性） |
| `--v-r-*`、`--tbl-cell-padding` | 同名 | 非颜色，不同步 |
| 封面/打印类（`--thm-*`、`--fd-r/g/b`、`--pn-fd-*`、`--v-fl-*`） | 新体系部分存在 | 忽略清单（思源不消费） |

> 实现记录：`tools/palette-sync.mjs` SYNC_MAP + TRANSLATE（新名引用→旧名，28 处/文件）；同步后值引用的新体系名（db/df 系）自动翻译回旧体系命名。

## 模块职责表

| 模块/文件 | 职责 | 不负责 |
|---|---|---|
| script/api.js `获取文件Savor` | 校验响应体 code===0，非 0/异常回调 null | 不改其他 API 函数 |
| script/theme-load-by-config.js | 配置清洗（仅保留白名单键）+ 初始化写入 + 功能挂载 | 不做 UI 渲染 |
| styles/vlook/vlook-30-*.css（10+1） | 定义 VLOOK 层变量（含补洞 5 组 + 悬空 2 个）与配色值 | 不定义 --b3-*/--m-* |
| styles/my-theme-config(-dk).css | --m-* 映射层 | 不直接消费 --b3-* |
| styles/theme-conifg(-dk).css | --b3-* 映射层（补官方缺失 + 去重） | 不写思源选择器规则 |
| styles/v-dock-*、v-block-*、custom-* | 思源 UI/内容块规则（本次仅修复其消费的变量，不动选择器） | 不新增配色值 |
| tools/palette-sync.mjs | 从源提取变量值表，按映射表写回 vlook-30 | 不改映射逻辑外的样式 |
| tools/theme-check.mjs | 三层覆盖契约静态校验（exit code 报告） | 不改任何文件 |
| script/theme-load-switchbutton.js | 11 项配色按钮注册（新增 note） | 不改切换机制 |

## 关键数据流

```mermaid
sequenceDiagram
    participant U as 用户点击配色按钮
    participant SW as switchbutton
    participant K as 思源内核
    U->>SW: activateThemeEffect(option)
    SW->>SW: clear + loadStyle(link id=theme-color-style-MiniVook-*)
    SW->>K: 写入文件Savor(config.json)
    Note over K: 修复后仅写白名单键（无 code/msg/data）
    K-->>SW: 200
    Note over SW: 重载后 applySavedThemeEffects 读取并恢复
```

## 非功能约束

### 错误处理表

| 场景 | 处理方式 |
|---|---|
| getFile 返回 {code≠0} 或非 JSON | 回调 null，走首次初始化分支并重写干净配置 |
| config 含未知/错误键 | 载入时清洗，只保留 `mvButton*` 白名单 |
| 新体系变量找不到旧名映射 | 记入忽略清单（日志），不中断同步 |
| palette-sync 写回前文件差异异常 | 先备份至 tools/.backup/（gitignore），失败即回滚 |
| CDP 页面未就绪 | 重试 3 次后失败退出，输出已收集结果 |

### 安全表

| 项 | 约束 |
|---|---|
| 凭据 | 思源本地无鉴权码；工具不处理 Token（api.js 空 Token 维持现状） |
| 脱敏 | 文档与截图不含机器名之外的个人敏感信息 |
| 最小权限 | 工具只写 tools/.backup/ 与目标 vlook-30 文件 |

### 可运维表

| 项 | 方案 |
|---|---|
| 日志 | 工具输出同步/校验摘要；theme-check 非零退出码即失败 |
| 健康检查 | CDP 探针输出未解析变量清单（期望空） |
| 配置 | 映射表内嵌 palette-sync.mjs 顶部常量并同步至本文档 |

## 决策索引表

| 编号 | 主题 | 状态 | 日期 |
|---|---|---|---|
| ADR-001 | 配色同步策略（值级同步） | 采纳 | 2026-11-03 |
| ADR-002 | 缺失样式补充方式（conifg 层集中） | 采纳 | 2026-11-03 |
| ADR-003 | 新增 note 主题 | 采纳（用户确认） | 2026-11-03 |
| ADR-004 | 测试方式裁决（CDP 替代视觉） | 采纳 | 2026-11-03 |

## 风险与未验证项

- [假设] 旧→新映射表中「待定名」项可全部按值锚点定名；若个别无法定名则进入忽略清单并在 ADR-001 影响清单登记。
- [推测] x-bug320 定制构建中的配色即用户期望的「新版配色」（文件名与主题一一对应）；如用户另有期望值来源需回退。
- [未知] 思源对 theme.json version 变更后的缓存刷新行为；不生效则提示用户手动重载。
- [风险] note 源文件 718KB，移植裁剪不当会超体积预算（≤300KB），需在 T5 校验。
- [待确认] 无。用户决策已通过 ask_user_question 确认（note 主题新增）。
