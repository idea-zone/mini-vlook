# 文档树展开箭头尺寸与间距

2026-11-11；本轮覆盖范围VERIFIED，MV-BUG-0049。[用户截图](../../sources/20261111_文档树展开箭头/用户反馈.png)为SOURCE，反馈展开图标太小且贴近色带。初始实际宿主SVG14px，根行arrow x50，12px根块止于x54，toggle高22px；源码与实际DOM为OBSERVED。

## 修复

限定.sy__file内原生toggle节点：inline-flex居中、高24px、margin-inline-start增加12px，SVG宽高20px、禁止flex收缩。保留宿主每层24px padding，不覆盖open旋转transform，不改变隐藏叶节点的visibility/无灰点政策。箭头和后续图标文字整体右移18px（12px间距+6px SVG增量），各层仍递进24px；根箭头最终x62，色块止x54，间隔8px。原节点、宿主点击处理器保留，其它面板图标不变。

## 自动验证及实际命令

```powershell
$env:NODE_PATH='C:/Users/bug320/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'larger disclosure' tools/tests/appearance-browser.test.mjs
node --test --import ./tools/.backup/runtime-init.mjs --test-name-pattern 'MV-BUG-0049' tools/tests/appearance-browser.test.mjs
node tools/theme-check.mjs
git diff --check -- styles/v-dock-file-tree.css.css tools/tests/appearance-browser.test.mjs
```

[修复前0/1](evidence/red.txt)精确失败14 != 20；[修复后专项4/4，0跳过](evidence/green.txt)。新用例覆盖明暗×标准/紧凑×320/180px树宽：根/子/孙20px SVG、至少28×24px点击区域、根箭头距12px色块至少8px、24px层级差、长标题不撑出、16次原handler调用和旋转状态恢复、隐藏叶无灰点、其它面板SVG仍14px；原虚拟树/颜色/宽轨道回归继续通过。theme-check为56文件、dangling/missingOfficial/perThemeMissing/syntax全0；diff检查通过。本轮未重跑完整套件；历史69项不是本轮全量结果。

## Computer Use与恢复

使用指定49717工作区。重载后实际根箭头20×20、x62，第二级x86，根点击区28×24、子级52×24（包含深度padding），色带仍x42/12px，根箭头与色块间隔8px。真实点击“我的笔记本”切换true→false→true，原生旋转及展开/折叠正常，未点击用户文档或修改内容。见 [浅色](evidence/light.jpg)、[深色](evidence/dark.jpg)。首次重载截图采到启动帧/旋转过渡，不作通过依据，刷新观察后覆盖为稳定截图。

本轮基线为Bug320/light、未融合，第一/第三笔记本展开。测试后palette/mode/merged、当前文档稳定node-id、13个根行展开状态与 [baseline.json](evidence/baseline.json) 完全一致，见 [restored.json](evidence/restored.json)、[恢复截图](evidence/restored.jpg)。没有正文/AV编辑、用户页签增删或窗口/viewport更改；底栏显示，console error为空，临时验收标签关闭。

真实只覆盖Bug320明暗和根节点点击，完整配色/真实极窄/原生客户端及125%等历史门禁保留。0049回到待验证，本次箭头范围通过，不整体关闭。关联v1.0.8 C54/T15、ADR035补充；版本草稿及产品3.7.5保持。
