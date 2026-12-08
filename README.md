# 急救信息与就医导航 · 静态骨架（示例）

第二轮：本机急救卡升级为 v2 数据结构，填写页改为以下拉和勾选为主，查看页按急救人员阅读顺序排版（大字号、高对比）。所有规则内容均为占位并标注「示例，待核实」，依据公开指南，待核实，不构成医疗建议；紧急情况请直接求助当地急救服务。本版本不含任何电话号码，拨号入口只显示占位说明。

## 本地预览

在项目目录执行：

```
python3 -m http.server 8000
```

然后浏览器打开 `http://localhost:8000/`。说明：service worker 与 manifest 需要通过 HTTP 访问，直接以 `file://` 方式打开可能无法安装或离线工作。

## 安装与部署

- 支持 PWA 的浏览器可用「添加到主屏幕」安装。
- `manifest.webmanifest` 的 `start_url` 与 `scope` 均为 `./`，service worker 用相对路径注册，缓存清单也全是相对路径，可直接部署到站点子路径 `/sos-medical-guide/` 下。
- 浏览器需要安全上下文；`localhost` 视为安全上下文，线上请使用 HTTPS。
- 离线时走 service worker 缓存的页面 shell，急救卡数据来自本机存储，首页、填写页、查看页均可打开。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `index.html` | 页面外壳，含 meta CSP 与外部脚本引用 |
| `css/app.css` | 全部样式，浅色、手机竖屏优先；含大字号查看页样式 |
| `js/config.js` | 号码与版本配置；号码当前为空字符串，版本为 `0.2.0-skeleton` |
| `js/data.js` | 红线条目与症状入口的示例数据 |
| `js/card.js` | 急救卡 v2 的读写、v1 迁移、填写页与查看页渲染 |
| `js/app.js` | hash 路由与首页、入口占位页渲染 |
| `js/guard.js` | 防嵌入脚本 |
| `js/sw-register.js` | 以相对路径注册 service worker |
| `sw.js` | 缓存名 `sosmg-shell-v2` 的离线外壳，激活时清理旧缓存 |
| `manifest.webmanifest` | PWA 安装信息 |
| `icons/` | SVG 源文件与生成的 PNG 图标 |
| `tools/gen_icons.py` | 图标生成脚本（仅标准库） |

## 急救卡 v2 数据结构

存储键 `sosmg.v2.card`，`schemaVersion` 为 2。读取时容错：字段缺失或类型不对一律按未填写处理，不抛异常。

| 字段 | 说明 |
| --- | --- |
| `height` / `weight` | 数字字符串；身高整数 30–250 cm，体重 2–400 kg 且最多一位小数，可留空；超范围不允许保存 |
| `bloodType` | `A` / `B` / `AB` / `O` / `unknown`（不清楚）/ 空（请选择） |
| `rh` | `positive`（阳性）/ `negative`（阴性）/ `unknown`（不清楚）/ 空（请选择） |
| `bloodNote` | 血型备注；迁移时无法识别旧文本保留的原文，查看页一并显示 |
| `chronic` | 慢性病多选值：`hypertension`、`heart`、`diabetes`、`asthma`、`epilepsy`、`stroke`、`kidney`、`liver`、`bleeding`、`pregnancy`、`other` |
| `chronicHeart` | 心脏病细分：`coronary`、`heartFailure`、`arrhythmia` |
| `chronicOtherText` | 慢性病「其他」补充文字 |
| `allergies` | 过敏多选值：`penicillin`、`cephalosporin`、`sulfonamide`、`nsaid`、`contrast`、`latex`、`food`、`none`（无已知过敏）、`other`；`none` 与其他所有值互斥 |
| `allergiesOtherText` | 过敏「其他」补充文字 |
| `medications` | 用药类别：`antihypertensive`、`antidiabetic`、`anticoagulant`、`antiplatelet`、`asthmaInhaler`、`antiepileptic` |
| `medicationsSupplement` | 用药「补充」文字，始终可见 |
| `implants` | 植入物/特殊情况：`pacemaker`、`stent`、`joint`、`transplant` |
| `languages` | 沟通语言：`zh`、`en`、`vi`、`other`，可多选 |
| `languagesOtherText` | 语言「其他」补充文字 |
| `contacts` | 联系人数组，每项 `{ name, phone }`，最多 5 位；姓名与电话都为空的行不保存 |

过敏「无已知过敏」在勾选时自动取消其他所有项（并清空/隐藏「其他」补充文字），勾选其他项时自动取消它；保存前再做一次兜底校验。所有占位示例电话均为 `000-0000` 这类明显非真实号码，电话是普通文本，不校验、不生成链接。

## v1 迁移规则

页面加载时，仅当 v2 键不存在且 v1 键（`sosmg.v1.card`）存在时执行一次迁移：

- 旧 `allergies` 自由文本 → v2 过敏「其他」补充文字，并勾选「其他」。
- 旧 `medications` 自由文本 → v2 用药「补充」文字。
- 旧 `bloodType` 文本：能精确识别 ABO 字母（可带「型」「血」「Rh」以及正负号/阳性/阴性）则映射到血型与 Rh 下拉；无法识别则选「不清楚」，并把原文保留到 `bloodNote`，查看页一并显示。
- 旧联系人（姓名/关系/联系方式）→ v2 联系人第一项：关系并入姓名（「姓名（关系）」），联系方式放入电话；空字段不生成内容。
- 先把迁移结果写入 v2、读回校验成功后，再删除 v1 键。迁移失败（如旧数据不是合法 JSON）时不删除 v1，按空卡处理并在页面给出温和提示，不影响页面正常使用。
- 「清空」会同时删除 v2 与 v1，避免清空后重新加载时旧数据被再次迁移（复活）。

## 首页文案

首页副标题与说明条统一为「依据公开指南，待核实」；症状入口占位页文案为「规则内容依据公开指南，待核实（示例）」。急救号码保持「待核实（占位）」，配置中为空字符串，不生成拨号链接。

## 安全约束

- meta CSP：`default-src 'self'`，脚本与样式仅同源外部文件；无内联脚本、无内联样式、无内联事件属性，DOM 输出只使用 textContent；不使用 `eval` / `innerHTML`。
- 无外部请求：不加载外部资源、字体文件或第三方统计；字体使用系统字体栈；无 CDN。
- 不接后端、不做登录、不上传数据；急救卡只写入浏览器本机存储。
- 防嵌入：`js/guard.js` 检测到页面被嵌入时隐藏页面主体。
- 所有号码集中在 `js/config.js`，当前为空字符串；界面不显示任何具体号码。

## 图标生成

SVG 源文件为手写的医疗十字示意；PNG 由脚本生成，仅使用 Python 标准库，无第三方依赖：

```
python3 tools/gen_icons.py
```

## 后续待办

- 公开指南规则核实后，把通过核实的内容填入结构占位。
- 号码经人工核实后写入 `js/config.js`，再由页面生成拨号链接。
- 实现本地加密导出与恢复码；当前两个按钮禁用并标「即将推出」。
- 补医院表 schema、真机安装与离线测试。
