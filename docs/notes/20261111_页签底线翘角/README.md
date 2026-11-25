# 页签底线翘角

2026-11-11；本轮覆盖范围VERIFIED，MV-BUG-0020。用户红框图为SOURCE；真实49717主窗口文档bar下角6px、readonly下角0px，底线3px为OBSERVED。推导根因ANALYZED：前轮仅清除单项下角，容器残留圆角让底线两端弯起。

目标：主窗口两段bar底线平直，保持每个标签顶部4px圆角、8px高低差及原生操作，数据库/设置/独立窗口隔离。开工时验证NOT_RUN；以下是本轮新增结果，不用历史68/68代替。


## 修复与验证

根因经本轮红绿回归及Computer Use确认（限定范围VERIFIED）：通用文档bar规则保留border-radius:6px，前轮仅清除了单项标签的下角；新3px下边框沿bar的圆角弯起，在首项前和“＋”前形成两处翘角。只在主窗口原生文档bar（含readonly段）设border-radius:0；标签上角4px、高低差8px、3px底线、按钮和外层密度保持，数据库/设置/独立窗口不扩大作用域。

实际命令（PowerShell，NODE_PATH同本项目既有测试环境）：

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'square rail ends' tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs tools/tests/*.test.mjs
node tools/theme-check.mjs
git diff --check -- styles/v-ui-surfaces.css tools/tests/appearance-browser.test.mjs
```

新增一项浏览器回归覆盖11配色×明暗×标准/紧凑×融合/未融合，检查两段bar的下角均0、底线3px且底边对齐，单项上角仍4px，数据库bar圆角仍6px。修复前 [0/1红例](evidence/regression-red.txt) 精确失败为6px != 0px；修复后 [1/1绿例](evidence/regression-green.txt)；最终完整 [69/69，0跳过](evidence/regression-final.txt)。theme-check为56文件，dangling/missingOfficial/perThemeMissing/syntax全0；diff检查通过。

## 实际界面与恢复

用户指定49717工作区，思源3.8.10。基线为Bug320/light、融合、标准密度，已有“全新的开始”及两个“未命名文档”，第三项当前；不是上一轮notes2基线。初始真实文档bar下角6px、readonly下角0px，见 [修复前](evidence/before.jpg)。重载后两段下角均0px、线宽3px，实际观察两处翘角消失，见 [浅色融合](evidence/after-light-fused.jpg)、[局部](evidence/after-strip.png)、[深色融合](evidence/after-dark-fused.jpg)、[深色未融合](evidence/after-dark-separate.jpg)。

已实际打开编辑器设置核对 [设置页](evidence/settings-check.jpg)。测试后恢复浅色与融合；palette/mode/merged/density、三项标题及激活状态、当前文档稳定node-id与 [baseline.json](evidence/baseline.json) 一致，见 [restored.json](evidence/restored.json) 与 [恢复截图](evidence/restored.jpg)。未编辑/创建/关闭用户文档，未调整原生窗口或viewport；底栏显示，console error为空，验收临时标签已关闭。

范围：真实仅Bug320代表场景，其余配色和密度为自动回归；原生客户端、125%、真实大量插件等历史门禁保持，0020仅本轮翘角范围通过，不整体关闭。关联v1.0.8 C56/ADR036/T12，版本仍草稿，产品仍3.7.5。
