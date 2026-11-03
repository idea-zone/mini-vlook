# Proposal — mini-vlook 主题修复与配色更新（v1.0.0+20261103）

> 状态：正式（实现与验证完成，见 tasks.md 状态列与 notes 验证结果） | 责任人：bug320（Agent 执行） | 评审日期：2026-11-03（自评） | 来源引用：docs/sources/20261103_用户需求与环境.md；docs/notes/20261103_主题修复_勘察记录/勘察_变量链与配置链问题清单_20261103_091500.md | 适用范围：tests/siyuan_workspace/data/themes/mini-vlook

> 版本关系：Previous 无（首版） | Current v1.0.0+20261103（草稿） | Change Summary：首次建立，覆盖配置链修复、变量链修复、官方缺失样式补充、VLOOK 2026.10.1 配色同步、新增 note 主题 | Reason：新版 vlook-30 配色体系存在变量链断裂与官方样式缺失，且配色源已换代 | Impact：styles/、script/、theme.json、tools/（新增）、docs/（新增）

## 为什么做

新版主题（styles/vlook/vlook-30-*.css，自 VLOOK 旧体系移植 + 思源适配）存在「错乱与缺失样式」：三层变量链（--v-/--ac-* → --m-* → --b3-*）中多处被消费变量在新配色文件中未定义，导致声明整体失效；对照思源 3.8.9 官方主题缺 38 个 --b3-* 变量；配置加载链把 API 错误体当配置持久化，动态配色切换不恢复。同时用户要求以 VLOOK 2026.10.1（新命名体系）同步各配色，并新增 note 主题。

问题证据与等级标注见 `docs/notes/20261103_主题修复_勘察记录/勘察_变量链与配置链问题清单_20261103_091500.md`（P1-P6）。

## 目标

1. 任一配色（11 套）× 亮/暗下，主界面、编辑区、设置面板、内容块无失效声明导致的错乱与回退默认。
2. 配色值与 2026.10.1 源一致（6 家族 ← released；x-* ← 定制构建；owl 保持；note 新增）。
3. 动态配色切换状态可持久化并在重启后恢复。
4. 变量链三层覆盖契约可机器校验并全部通过。

## 核心用户

- 主题使用者：在思源 3.8.9 中使用 mini-vlook 的作者本人（单机桌面端）。
- 主题维护者：后续迭代配色的维护流程（palette-sync 工具 + 校验器）。

## 系统边界

- 只改 `tests/siyuan_workspace/data/themes/mini-vlook/` 内主题资产与其文档；不改思源内核、不改官方主题、不改 `conf/conf.json`。
- `data/snippets/MiniVlook.config.json` 通过主题运行时自愈修复（文件在主题目录外）。
- 不做移动端适配（theme-load-by-config.js 已跳过 mobile）。
- 不重建 VLOOK 完整组件样式（TOC/导航等 Typora 专属），只覆盖变量链与思源 UI。

## 核心能力

- C1 配置加载链健壮化（code 校验 + 配置清洗 + 自愈重写）
- C2 vlook-30 变量链修复（恢复 5 组丢失变量 + 定义悬空变量）
- C3 官方缺失 --b3-* 补充（mindmap/PDF 新命名/字体/on-surface-lighter 等）
- C4 配色同步工具化（tools/palette-sync.mjs + 旧→新映射表）与静态校验器（tools/theme-check.mjs）
- C5 note 主题移植与切换入口
- C6 亮暗 × 11 配色的 computed-style 断言测试与截图证据

## 明确不做什么

- 不重构 theme-vlook-plugin.js 等功能脚本（除非配置链修复必须）。
- 不做全量 209 个新变量的反向映射（只映射被三层链与现存规则实际消费的名字）。
- 不改 owl 配色值（无 2026.10.1 对应源）。
- 不引入构建管线（工具脚本独立运行）。

## 核心价值

以契约 + 工具把「配色移植」从手工比对变成可重复流程，消除变量链断裂这一类错乱根源。

## 成功标准

- 主观：用户在主界面/编辑区/设置/内容块目视复核无错乱。
- 客观：theme-check 校验 0 缺口；CDP 探针亮/暗 0 未解析变量；抽样配色值与源一致。

## 术语定义

| 术语 | 定义 |
|---|---|
| 变量链 | vlook-30 配色文件定义 VLOOK 变量（--v-*/--ac-*），my-theme-config 映射为 --m-*，theme-conifg 映射为 --b3-* 的三层结构 |
| -lg/-dk | 同一变量在 :root（light）与 html[data-theme-mode="dark"]（dark）作用域的成对取值后缀 |
| released 源 | VLOOK-released-V2026.10.1\released\themes 下 7 家族官方发布主题（新命名体系） |
| 定制构建源 | VLOOK-V2026.10 根目录 vlook-x-bug320/siyuan-aurora/siyuan-frost.css（新命名体系） |
| 悬空变量 | 被 var() 引用但全仓无定义的 CSS 自定义属性 |
| 探针 | 对每个 --b3-* 变量构造 `color: var(--X)` 元素并读 computed style 的运行时检测手段 |

## 技术约束

- 运行环境：思源 3.8.9 桌面端（Electron/Chromium），主题经 theme.js 动态加载。
- CSS 自定义属性作用域：dark 依赖 `html[data-theme-mode="dark"]`。
- 工具脚本：Node ≥ 24（palette-sync/theme-check，原生能力，无第三方依赖）。
- 仓库规则：specs 先行；docs/ 只放知识资产；源码/工具入项目目录（tools/）。

## 验收标准

### 功能验收

- [ ] 11 套配色 × 亮/暗加载后，`tools/theme-check.mjs` 静态校验通过（0 缺口）。
- [ ] CDP 运行时探针：官方 186 个 --b3-* 在亮/暗下均可解析（0 个未解析）。
- [ ] 思源四区域（主界面/编辑区/设置/内容块）代表元素 computed-style 断言通过（标题顶边框 5px、mindmap 线色、PDF 色板、blockquote 边框、表格偶行底色、字体族等）。
- [ ] 切换配色 → 重载 UI → 配色自动恢复（P1 修复生效）。
- [ ] note 主题出现在切换按钮并可加载。

### 性能验收

- [ ] 主题加载无新增网络请求瓶颈：vlook-30-note.css 体积 ≤ 300KB。
- [ ] palette-sync 单主题处理 ≤ 5s。

### 边界场景

- [ ] MiniVlook.config.json 不存在/损坏/含错误键三种状态下，主题加载不报错且自动写回干净配置。
- [ ] 思源 API /api/file/getFile 返回 {code:404} 时获取文件回调收到 null（不误判为有效配置）。
- [ ] 亮暗切换（data-theme-mode）后所有断言在两种模式分别通过。
- [ ] 未映射的新体系变量（封面/打印类）被忽略且不报错。

## 重要约束

- docs/ 只放知识资产；工具入 tools/；证据截图入 notes 活动目录。
- 未验证结论不得在 artifacts 表述为事实（本版本以「草稿」发布，验证完成后转「正式」）。
