# 预置色板线框修订测试报告

## 范围

- 缺陷：MV-BUG-0062
- 关联：C101 / ADR081 / T65
- 日期：2026-11-30
- 来源等级：用户附图和文字为 SOURCE/DECIDED，代码走读为 OBSERVED，以下自动与夹具结果为 VERIFIED。

## 验收用例

| 用例 | 预期 | 实际 |
| --- | --- | --- |
| 常规色号 | 文档底色、对应彩色文字、对应彩色边框、无内描边 | 通过。浏览器夹具 1/1 |
| 强调色号 | 实色背景、按色号选择对比文字、公共边框、无内描边 | 通过。浏览器夹具 1/1 |
| 普通行内代码 | 不写入色号属性 | 通过。浏览器夹具 1/1 |
| 文本改写 | 合法色号重新标记，非法文本清除属性 | 通过。浏览器夹具 1/1 |
| 23 种色号 CSS | 常规/强调规则、对比字色和变量完整 | 通过。静态 49/49 |

## 实际命令与证据

```powershell
node --test tools/tests/color-code-css.test.mjs
node --test tools/tests/css-parse.test.mjs
node tools/theme-check.mjs
node --check script/color-code-tags.js
node --check script/content-style.js
git diff --check
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test tools/tests/color-code-tags.test.mjs
```

结果为静态 CSS 49/49、CSS 解析 4/4、`theme-check` 的 dangling=0、missingOfficial=0、perThemeMissing=0、syntax=0、脚本语法通过、`git diff --check` 通过。浏览器夹具 4/4 通过。

首次直接运行浏览器用例时，环境未提供 `playwright` 模块。设置项目已有 `NODE_PATH` 后，受限沙箱的临时目录创建触发 `ENAMETOOLONG`。在用户批准的沙箱外重跑后取得上述 4/4 结果。

## 边界与待验证

浏览器夹具覆盖主题 CSS 与标记脚本的实际计算样式。真实思源页面、桌面客户端、暗色实景和用户附图对应页面尚未通过 Computer Use 核对，因此缺陷状态保持「修复中 / 待验证」，不关闭 MV-BUG-0062。
