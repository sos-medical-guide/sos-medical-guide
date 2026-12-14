# 急救信息与就医导航 · 静态骨架

版本 `0.6.0-i18n`。纯 HTML / CSS / 原生 JS，无构建步骤、无外部请求（地图瓦片除外，且只在用户打开地图视图后请求）。本版本在四种语言界面、拨号入口、本机定位落地、本机急救卡、症状两级菜单与危险信号横幅、附近医院列表与 Leaflet / OSM 地图之上，完成四种界面文案翻译，并接入症状资料的 en / vi / th 机器翻译译文。

页面固定文案一律从 `i18n/*.json` 取值。来自公开资料的内容逐条附小字标签「依据公开资料·待复核」。首页说明条载明：仅供了解，不是诊断，紧急情况请直接拨打急救；本页信息来自公开资料，尚未经人工复核；不构成医疗建议。

## 本地预览

在项目目录执行：

```
python3 -m http.server 8000
```

然后浏览器打开 `http://localhost:8000/`。service worker 与 manifest 需经 HTTP 访问；直接以 `file://` 打开可能无法安装或离线工作。调度方负责启动服务，本仓库不含任何服务启动脚本。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `index.html` | 页面外壳，meta CSP、外部脚本与样式引用；静态文字使用 `data-i18n`，由 JS 启动后填充 |
| `css/app.css` | 全部样式；系统字体栈含中文、泰文、越南文系统字体；`[hidden]` 强制 `display:none` |
| `i18n/zh.json` | 中文完整词库，扁平 key→文字，支持 `{param}` 参数 |
| `i18n/en.json` / `vi.json` / `th.json` | 与中文相同的 key 集合，已翻译为对应语言（机器翻译，待人工复核） |
| `js/i18n.js` | 同源相对路径加载词库、内存缓存、`t(key, params)`、语言匹配与切换 |
| `js/dial.js` | 号码格式校验、主号码选择、其余号码筛选（纯函数，不含号码） |
| `js/location.js` | bbox 最小面积匹配、所在地白名单读写（纯函数，不写坐标） |
| `js/config.js` | 应用版本与规则版本标识；不配置号码 |
| `js/data.js` | 旧版症状入口数据槽，已不再使用，保留仅为兼容预缓存清单 |
| `js/symptom.js` | 症状索引/类别数据加载、内存勾选状态、勾选页与结果页渲染、危险信号横幅 |
| `js/hospital.js` | 医院数据加载、城市下拉与列表卡片、来源链接、内存距离排序、图例与 Leaflet 地图视图 |
| `data/` | 调度方核对数据：`emergency-numbers.json`、`regions.json`、`hospitals.json`、`symptoms/index.json` 与 `symptoms/*.json`；另有症状资料译文 `symptoms-i18n/<lang>/<id>.json` |
| `icons/hospital/` | 7 个手绘单色线条 SVG 事实图标（当前颜色，24×24） |
| `vendor/leaflet/` | Leaflet 1.9.4 官方 dist 文件、许可证与 SHA-256 清单 |
| `js/card.js` | 急救卡 v2 的读写、v1 迁移、填写页与查看页渲染 |
| `js/app.js` | 路由、首页拨号区、语言切换、定位说明层与选国家层 |
| `js/guard.js` | 防嵌入脚本，提示文字由 i18n 填充 |
| `js/sw-register.js` | 以相对路径注册 service worker |
| `sw.js` | 缓存名 `sosmg-shell-v11`；整个 `data/` 路径请求网络优先并运行时缓存 |
| `manifest.webmanifest` | PWA 安装信息 |
| `icons/` | SVG 源文件与生成的 PNG 图标 |
| `tools/gen_icons.py` | 图标生成脚本（仅标准库） |

## 多语言规则

- 四语言已翻译；en / vi / th 为机器翻译，待人工复核。
- 语言顺序：`localStorage` 的 `sosmg.lang`（用户手动选过）→ `navigator.languages` 依次匹配 `zh*` / `en*` / `vi*` / `th*` → 中文；启动时加载四份词库，手动切换后立即重渲染。
- 右上角固定选择器有四个选项；触控目标不小于 44px。切换后立即重渲染当前页面与已打开的弹层，不刷新，并同步 `<html lang>`（中文写 `zh-CN`）。
- `t(key, params)` 缺 key 时先回退中文词库，仍缺则显示 key 本身；只用 `console.debug`，不产生 error / warn。
- 非中文界面在页脚显示「部分文字为机器翻译，待复核」。
- 界面文案不写在 JS / HTML 里；新增文案必须先加 key 再到四个词库补齐同 key。
- 系统字体栈：`-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans Thai", "Thonburi", "Noto Sans Vietnamese", sans-serif`，不引入字体文件。

## 数据文件结构

下列文件来自调度方核对结果，代码在文件缺失时安静降级，不报错。数据条目内容不由本仓库改写。

`data/emergency-numbers.json`：

```json
{
  "schema_version": 1,
  "countries": [
    {
      "code": "VN",
      "name": { "zh": "...", "en": "...", "vi": "...", "th": "..." },
      "numbers": [
        {
          "id": "vn-ambulance",
          "service": "ambulance",
          "label": { "zh": "...", "en": "...", "vi": "...", "th": "..." },
          "number": "...",
          "source_url": "...",
          "quote": "...",
          "verified": false,
          "review_status": "..."
        }
      ]
    }
  ]
}
```

- 只支持 `VN` 与 `CN` 两个国家代码。
- 主按钮取该国第一条 `service === "ambulance"` 且号码格式合法的记录；没有则取第一条 `unified`；都没有时按钮显示「号码待核实」且禁用，不生成拨号链接。
- 号码写入 `href` 前必须匹配 `^[0-9]{2,6}$`，否则按无号码处理。
- 其余合法号码列在「其他紧急号码」折叠区，每条含拨号链接、「待人工复核」小字与「来源」外链；外链仅在用户点击后打开，带 `rel="noopener noreferrer"` 与 `target="_blank"`。

`data/regions.json`：

```json
{
  "schema_version": 1,
  "entities": [
    {
      "id": "vn-hcmc",
      "country": "VN",
      "level": "city",
      "name": { "zh": "...", "en": "...", "vi": "...", "th": "..." },
      "bbox": { "south": 0, "west": 0, "north": 0, "east": 0 }
    }
  ]
}
```

- `level` 为 `city` / `province` / `country`；越南细到胡志明市与河内，中国到省级。
- 坐标落入多个 bbox 时取面积最小者；只落入国家级 bbox 时仅显示国家名。
- 不做反向地理编码，不调用任何在线或付费接口。

`data/symptoms/index.json`：

```json
{
  "schema_version": 1,
  "categories": [{ "id": "chest-pain", "file": "chest-pain.json" }]
}
```

- 首页只读该索引；类别文件读不到就不显示该类别，全部缺失时显示「资料整理中」。
- 索引按产品顺序排列，后续类别文件到位后只需增加一行。

`data/symptoms/<id>.json`（症状、红旗、原因、来源）：

- 顶层字段：`id`、`name{zh}`、`intro{zh}`、`symptoms[]`、`red_flags[]`、`causes[]`、`sources[]`、`children_reserved`。
- `symptoms` / `red_flags` 条目：`id`、`label{zh}`、`source_ids[]`、`children[]`（界面不提供第三层入口）。
- `causes` 条目：`id`、`name{zh}`、`note{zh}`、`frequency`（`common` / `less_common`）、`ratio`（`null` 或含 `value` / `population` / `source_id` / `quote`）、`supporting_symptoms[]`、`source_ids[]`。
- `sources` 条目：`id`、`title`、`org`、`year`、`url`、`quote`、`quote_lang`、`retrieved`、`verified`、`review_status`；URL 仅在用户点击时打开。
- 多语言字段按 `field[lang]` 读取，缺失回退 `field.zh`；命中非中文字段时在对应块旁显示复核标签。勾选状态只存内存，不写本机存储、不进 URL。

`data/symptoms-i18n/<lang>/<id>.json`（症状资料机器翻译译文，共 en / vi / th × 8 类 24 个文件，从译文结果原样复制）：

```json
{
  "schema_version": 1,
  "id": "chest-pain",
  "lang": "en",
  "machine_translated": true,
  "name": "...",
  "intro": "...",
  "symptoms": { "s01": "..." },
  "red_flags": { "r01": "..." },
  "causes": { "c01": { "name": "...", "note": "..." } }
}
```

- 启动时预译三种语言的全部类别文件；缺文件静默回退中文，不报错。
- 界面语言非中文时，类别名、intro、每条症状、每条危险信号、每个原因的 name / note 优先用译文，缺项回退中文；命中译文的块旁显示 `tag.machine`（机器翻译·待复核），危险信号横幅中引用的译文同样带标签。
- 仅当页面确实存在回退中文的块时显示 `symptom.zh_only` 提示；来源列表的 title / org / quote 保持原文，不翻译。
- 这些文件在 `data/` 路径下，随其他数据一起网络优先读取并写入运行时缓存，访问过的语言可离线使用。

`data/hospitals.json`：

```json
{
  "schema_version": 1,
  "cities": [
    {
      "id": "vn-hcmc",
      "country": "VN",
      "name": { "zh": "...", "en": "...", "vi": "..." },
      "hospitals": [
        {
          "id": "vn-hcmc-003",
          "name": { "local": "...", "en": null, "zh": "..." },
          "name_source": { "source_url": "...", "quote": "..." },
          "address": { "text": "...", "source_url": "...", "quote": "..." },
          "coordinates": null,
          "ownership": null,
          "grade": null,
          "emergency_department": { "value": true, "source_url": "...", "quote": "..." },
          "night_holiday_emergency": null,
          "pti_direct_billing": null
        }
      ]
    }
  ]
}
```

- 城市顺序按数据来源排列，城市内保持文件原顺序；只保留官方页面明确写有急诊的医院。
- 医院名称：中文取 `name.zh`，英文取 `name.en`（缺失回退 `name.local`），越南文取 `name.local`，泰文取 `name.en` 或 `name.local`；`name.local` 作为小字显示。地址使用 `address.text` 原文。
- 事实图标（PTI 直付、三甲、两甲、公立、私立、急诊、夜间/节假日急诊）只在对应事实存在且为真时显示，并且始终伴随文字；其他等级原文以文字标签显示，不配图标。每条事实后有「来源」外链，指向该事实的 `source_url`。
- 默认城市取已保存所在地的 `entityId` 对应城市；对应不上时取当前国家第一个城市；没有所在地时取第一个城市。用户选城市只留内存。
- 距离只在本会话同意定位成功且医院有来源坐标时计算，单位公里、保留一位小数，无坐标医院排在后面；坐标不写入存储、URL 或日志。
- 医院类型字段：`type` 取 `general_emergency`（综合急诊）或 `specialty`（专科）；`specialty_field` 为专科领域（如 eye / ent / tropical / obstetrics / pediatrics / cardiac / psychiatric / chest / trauma_ortho），综合医院为 `null`；`type_basis` 为 `{source_url, quote}`，记录类型判断所依据的原文；医院层 `source_type` 按 `name_source`、`address`、`coordinates` 的 `source_url` 域名归类为 `gov_directory` / `hospital_official` / `wikipedia` / `other`（并列优先级：hospital_official > gov_directory > wikipedia > other）。
- `coordinates` 字段另有 `source_type`，按坐标 `source_url` 域名归类为 `wikipedia` / `osm` / `hospital_official` / `gov_directory` / `other`。

## 定位与隐私

- 首次使用且没有已保存的所在地时，先显示页面内说明层；只有用户点「同意并定位」后才调用 `navigator.geolocation.getCurrentPosition`，参数为 `timeout: 8000`、`enableHighAccuracy: false`、`maximumAge: 0`。
- 拒绝、超时、出错或无法落到 VN / CN 时显示「选择国家」层，下拉只有越南、中国两项。
- 所在地只保存 `{ country, entityId, source }` 到 `localStorage` 的 `sosmg.loc.v1`（手动选择时不含 `entityId`）。坐标只作为函数入参参与计算，用完即弃：不写入存储、不写日志、不放 URL、不上传。
- 首页「当前所在地」旁的「更改」可随时重新进入选择流程。没有选择过且未定位时，拨号区显示「请先选择所在地」且不显示任何号码。

## 急救卡 v2 数据结构

存储键 `sosmg.v2.card`，`schemaVersion` 为 2。读取容错：字段缺失或类型不对一律按未填写处理，不抛异常。查看页即使完全没有存储数据，也逐项列出八项（血型含 Rh、过敏、慢性病、用药、植入物/特殊情况、紧急联系人、身高体重、沟通语言），每项显示「未填写」，并附「去填写」入口。

| 字段 | 说明 |
| --- | --- |
| `height` / `weight` | 数字字符串；身高整数 30–250 cm，体重 2–400 kg 且最多一位小数，可留空 |
| `bloodType` | `A` / `B` / `AB` / `O` / `unknown` / 空 |
| `rh` | `positive` / `negative` / `unknown` / 空 |
| `bloodNote` | 迁移时无法识别的旧文本原文 |
| `chronic` | 慢性病多选值，含 `heart` 与 `other` |
| `chronicHeart` | 心脏病细分：`coronary`、`heartFailure`、`arrhythmia` |
| `chronicOtherText` | 慢性病「其他」补充文字 |
| `allergies` | 过敏多选值；`none` 与其他所有值互斥 |
| `allergiesOtherText` | 过敏「其他」补充文字 |
| `medications` | 用药类别多选值 |
| `medicationsSupplement` | 用药补充文字，始终可见 |
| `implants` | 植入物/特殊情况多选值 |
| `languages` | 沟通语言多选值：`zh`、`en`、`vi`、`other` |
| `languagesOtherText` | 语言「其他」补充文字 |
| `contacts` | 联系人数组，每项 `{ name, phone }`，最多 5 位；空行不保存 |

「无已知过敏」与其他项互斥；保存前再做一次兜底校验。联系人电话是普通文本，不校验、不生成链接。清空同时删除 v2 与 v1 键，避免旧数据被再次迁移；清空确认后直接重渲染当前查看页。

## v1 迁移规则

仅当 v2 键不存在且 v1 键存在时执行一次：旧过敏自由文本进入「其他」补充；旧用药自由文本进入用药补充；旧血型文本按 ABO 字母与 Rh 记号解析，识别失败选「不清楚」并保留原文到 `bloodNote`；旧联系人姓名/关系/联系方式合并为第一位联系人。先写入 v2 并读回校验成功后再删除 v1；失败则保留 v1 并按空卡显示。

## 离线与安全约束

- service worker：`sosmg-shell-v11` 预缓存外壳、四个词库、全部 JS、医院页 SVG 图标与 `vendor/leaflet/` 文件；数据文件不进预缓存清单，整个 `data/` 路径的 GET 走网络优先、成功响应写入 `sosmg-data-v11`，离线回退缓存。启动时会预读症状索引及其中全部类别、24 个译文文件与医院数据，因此离线时首页号码、症状卡片、勾选页与已缓存数据（含访问过的语言译文）均可用。
- fetch 处理对非同源请求直接返回，不调用 `respondWith`、不写入任何缓存；地图瓦片不进入 CacheStorage。
- meta CSP：`default-src 'self'`，`script-src 'self'`，`img-src 'self' data: https://tile.openstreetmap.org`；无内联脚本、无内联样式、无内联事件属性；DOM 输出只用 `textContent`，不使用 `eval` / `innerHTML`。
- 无 CDN、无外部字体；除用户打开地图视图后请求的 OSM 瓦片外，页面加载期间没有跨域请求。所有路径相对，可部署在 `/sos-medical-guide/` 子路径下。
- 不接后端、不做登录、不上传数据；急救卡与语言/所在地偏好只写浏览器本机存储。
- 防嵌入：`js/guard.js` 检测到页面被嵌入时隐藏主体。

## 图标生成

SVG 源文件为手写医疗十字示意；PNG 由脚本生成，仅用 Python 标准库：

```
python3 tools/gen_icons.py
```

## 第三方：Leaflet

- 版本：Leaflet 1.9.4（官方发布：`https://github.com/Leaflet/Leaflet/releases/tag/v1.9.4`；官网：`https://leafletjs.com`）。
- 许可证：BSD-2-Clause，文本见 `vendor/leaflet/LICENSE`。
- 文件与 SHA-256 清单：`vendor/leaflet/VERSION.txt`。其中每个哈希都在复制后的项目文件上用 `shasum -a 256` 实算，并与官方原件逐一比对一致。
- 瓦片使用 `https://tile.openstreetmap.org/{z}/{x}/{y}.png`，无 API key、无子域名；署名「© OpenStreetMap contributors」链接到 `https://www.openstreetmap.org/copyright`。只有进入地图视图才会请求瓦片；5 秒内没有成功瓦片、出现瓦片错误且无成功瓦片，或 `navigator.onLine` 为 false 时自动回到列表并提示。

## 后续待办

- en / vi / th 界面文案与症状资料译文均为机器翻译，待人工复核后替换。
- 实现本地加密导出与恢复码；当前两个按钮禁用。
