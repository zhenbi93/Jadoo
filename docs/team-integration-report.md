# Jadoo 04/05 功能合并协调报告

分支核对快照：2026-12-04

04 = Map event planner，05 = Daily Itinerary。本文供 Mainpage、Auth、Journal、Memories、Expenses 的开发成员协调合并。

## 1. 合并结论与分支范围

**主要协调点集中在共享代码：旅行更新接口、应用入口、Google Maps 加载和跨页刷新。** 04/05 与 Journal 的业务可以互补：前者管理计划，后者记录实际发生的到访、照片和费用。

04/05 使用 `feature/map-event-planner-itinerary` 的完整实现，包含地图规划、日程排序、驾驶路线、回归测试及地图英文设置，开发基座为 `a7cb0f3`。下表记录核对当日的其他分支版本。

| 已核对分支 | 版本 | 合并判断 |
| --- | --- | --- |
| feature/auth-pages | cdbef9b | 低风险；接纳登录、注册和登录后回跳，保留 04/05 的路由参数。 |
| feature/mainpage | de6a7b9 | 优先协调；旅行更新接口、客户端方法、封面返回结构和请求解析需要手工整合。 |
| feature/journal | 492e52a | 功能互补；需要统一地图加载、旅行数据刷新和草稿保护。 |
| integrate/mainpage | ea15b56 | 已是 feature/mainpage 的祖先，采用最新版即可。 |
| MainPage | 1496d58 | 旧入口和城市名路由与正式 04/05 不兼容，保留其设计参考，采用 feature/mainpage 的实现。 |
| memories-expenses | b51c725 | 已包含在当前 main 基座中；继续开发时沿用本文的数据契约。 |

**按功能归属保留能力：** 04/05 负责 Event 计划写入、排序和路线；Journal 负责 Visit、照片和实际费用；Mainpage 负责旅行列表、增删改和封面；Auth 负责登录注册。共享文件需要合成这些能力。

文本预览中，Journal 与 04/05 在 `apps/api/src/app.ts` 冲突；Mainpage 还在 README、API 和路由文档冲突；旧 MainPage 在 `apps/web/src/main.jsx` 冲突。下一节列出的重复接口、语言和刷新问题也需要人工处理。

## 2. 合并时必须处理的共享代码

以下为建议的整合方案，需要相关功能成员共同确认并落实。

### 旅行更新只保留一个处理入口

两边都注册了 `PATCH /trips/:tripId`，先匹配的处理器会遮住另一边。统一为一个处理器，同时支持名称、目的地、日期与封面修改。

保留 04/05 的日期校验、越界计划转为未安排、路线清理。日期调整与新增、移动、排序统一采用旅行父行锁；Mainpage 现有 Serializable 事务一起协调。

### 客户端方法与封面返回结构一起调整

`api/trips.js` 的 `updateTrip` 第三参数分别为 `{ today }` 和 `AbortSignal`。建议统一为 `updateTrip(id, body, { today, signal } = {})`，同步调整日期对话框和 EditTripPage。

Mainpage 的 serializer 要求 Trip 带封面元数据，04/05 目前返回普通 Trip。统一返回结构和 ownership helper，更新响应需带封面数据。接纳 TripCover 迁移后，迁移数据库并重新生成 Prisma Client。

### app.ts 按请求类型组织解析和路由

封面需要 7MB JSON，需在全局默认 JSON 限制之前处理；Journal 照片沿用 multipart。客户端加入 FormData 支持，保留 JSON、401、错误和请求取消处理。

完整注册 auth、trips、events、photos、planner 和 journal 路由，保留 `createApp({ computeRoute })` 的测试注入。

### Journal 接入统一地图和刷新约定

Journal 自行加载的 SDK 未指定语言，先打开它可能让后续地图沿用中文。复用 `lib/googleMaps.js`，自动补全和地点详情统一英文偏好。

Journal 列表和详情的刷新依赖需补上 `trip.updatedAt` 或等效刷新通知。旅行日期变化后重新取数，保留范围外的实际到访，并接入草稿保护。

### 保留正式入口和 TripLayout 的行为

保留当前 data router，草稿保护的 `useBlocker` 依赖它；在正式 AppRoutes 接入 EditTripPage。旧 MainPage 的城市名 URL、固定 Rome/day-2 和占位页不接管入口。

接纳 Journal 页签样式时，保留 TripLayout 的日期编辑、`refreshTrip`、日期 URL 修正和 `requestPlanAction`。

## 3. Journal、Memories、Expenses 共用的数据契约

以下规则已在 04/05 及现有数据基座中采用，后续页面开发按此衔接。

| 事项 | 当前约定与后续影响 |
| --- | --- |
| 计划与实际分开 | Event 保存计划；Visit 保存实际到访、状态和感想；ExpenseItem 保存费用明细，Photo 关联 Event。改计划日期、顺序或备注时，保留已有实际记录。 |
| 页面按不同日期组织 | Itinerary 按 plannedDate 排计划；Journal 合并当日计划与实际到访，实际记录按 visitDate 展示；Memories 按 visitDate 归档。6 月 13 日的计划可以在 6 月 14 日实际到访。 |
| 未安排与临时到访 | 未安排 = origin 为 planned 且 plannedDate 为空。Journal 临时到访使用 unplanned；查询未安排时必须同时过滤 origin，避免把临时到访混进待规划列表。 |
| 状态与回忆 | 没有 Visit 的 Event 为 planned；有 Visit 后显示 visited 或 skipped。记录到访后，日程保留该站及其顺序。Memories 仅收录 visited，按实际日期归档。 |
| 分类 | 固定四类：sightseeing、food_drink、activities、other。新增类别留待后续统一修改数据库、API、表单和统计。 |
| 金额 | 采用整数 cents，币种来自 Trip.currency。预计费用与实际费用分别统计；null 表示未知，0 表示明确为零。空表单不得自动转换成 0。 |
| 费用写入 | Journal 有明细时，actualCostCents 与明细合计一致；skipped 的实际费用为 0。Expenses 延续现有汇总口径，临时到访参与实际费用，不补造预计费用。 |
| 地点与显示名称 | Event.name 是用户可编辑的事件名称，Place.name 是地点名称。刷新 Google 地点信息时保留用户名称。手动地图选点允许没有 Google Place ID，但需保存坐标与地址描述。 |

**三种操作需要使用清楚的名称：**

- **移至未安排：** 仅改变计划安排，保留 Event、Visit、照片和费用。
- **撤销到访：** 对原计划事件删除 Visit 及其费用明细，保留 Event 和照片。临时到访使用“删除临时到访”，同时删除对应 Event。
- **删除事件：** 删除整个 Event，同时删除其 Visit、费用明细和照片。确认弹窗应说明完整影响。

Journal 的临时到访删除和 Explore 的事件删除都要保持上述关联关系，避免删除后其他页面继续显示孤立记录。

## 4. 页面、日期与地图的共享约定

### 日期与排序

日期使用 `YYYY-MM-DD`，按日历日期处理。旅行起止日均计入范围，结束日晚于开始日；单日旅行需另行统一修改表单、API 和日期导航。

延长旅行保留现有计划；缩短旅行把越界计划移至未安排列表尾部，并清理越界日期的路线缓存。实际 visitDate 保持不变，Journal/Memories 继续展示历史记录。

数据库 `sortOrder` 是计划顺序来源。新增或跨日移动追加到目标尾部；同日排序提交完整顺序。Journal 的展示排序保留计划顺序字段。

### 导航、刷新与草稿

| 事项 | 统一约定 |
| --- | --- |
| 页面地址 | 使用 Trip UUID 和集中式 `paths.*`。Explore 的 `date` 接受具体日期或 unscheduled，`event` 选择已有事件；Itinerary 使用日期路径，可携带 event/mode。 |
| 首次进入和返回 | 首次进入日程默认今天，今天不在旅行范围时进入第一天；从日程 Add event 进入 Explore，再返回时保留来源日期。已有事件按自身日期打开，草稿内容不写进 URL。 |
| 日期修改后的刷新 | 通过 TripLayout 的 refreshTrip 更新共享上下文，相关列表和汇总重新加载。失效的日程日期回到第一天；失效的 Explore 来源日期回到 unscheduled。 |
| 未保存内容 | 页面跳转、浏览器返回、公共日期编辑和退出登录，都接入共享草稿保护。Journal 的编辑表单需要参与同一套行为。 |
| API 请求 | 沿用共享客户端和同源 session cookie，统一处理 401 回登录及请求取消；页面通过共享 API 读取数据。 |

### Google Maps 与路线

界面采用 Standard American English：地图统一 `language=en`、`region=US`，Places 使用 `en-US`。查询位置参考旅行目的地。保留已保存的用户名称和 Google 返回的当地专名。

**路线沿用用户排定的站点顺序，当前 UI 仅提供 driving。** Google 计算道路、距离和行驶时间；应用管理站点、顺序和缓存。当日计划站点包含 visited/skipped 事件，Journal 的实际记录变化保留计划路线顺序。

读取页面只获取缓存；点击 Update route 才调用计算接口。当天少于两个计划站点时不计算，未安排事件不参与路线。计划改变后显示 stale，用户更新后恢复 up_to_date。计算失败保留原计划及已有缓存；计算期间计划变化返回 `409 ROUTE_CHANGED`，客户端刷新后允许重试。

## 5. 合并前的协调事项与验收

### 需要共同确认的修改

| 协调事项 | 建议参与成员 | 建议落地结果 |
| --- | --- | --- |
| 旅行更新与封面 | Mainpage、04/05、API | 一个 PATCH 处理器；统一锁、日期规则、封面返回和 updateTrip 参数。 |
| 地图首次加载 | Journal、04/05、Memories | 共用加载配置，自动补全和地点详情沿用英文偏好。 |
| 共享刷新与草稿 | Journal、04/05 | 日期变更刷新所有相关视图；Journal 未保存内容参与公共操作保护。 |
| 数据含义与删除文案 | Journal、Memories、Expenses、04/05 | 沿用第 3 节契约，区分计划/实际、未安排/临时到访及三种删除相关操作。 |

建议在独立整合分支依次接入 04/05、Auth、feature/mainpage、Journal。共享 API 和数据契约的调整与对应调用方放在同一次整合中。

### 合并后重点验收四条调用链

1. **登录到建计划：** 登录/注册回跳 → 新建旅行 → Explore 搜索并保存 → Itinerary 显示正确日期与顺序。
2. **首页编辑到规划刷新：** 编辑旅行日期、目的地和封面 → 越界计划进入未安排 → 封面和目的地数据正确返回 → 04/05 标题、列表、汇总和路线状态同步。
3. **计划到实际再到回忆：** 日程事件 → Journal 记录到访、照片和费用 → Memories/Expenses 更新 → 返回日程，原计划与顺序保留；分别检查移至未安排、撤销到访和删除事件的结果。
4. **入口顺序与未保存编辑：** 分别先打开 Journal、Explore、Memories，地图与搜索均采用英文；在 Journal/Explore 有未保存内容时测试返回和公共日期修改，确认保留/放弃行为一致。

核对时，04/05 的 55 项测试通过（Web 18、API 37），前后端构建通过。整合验收围绕以上四条链补充简洁回归，优先覆盖共享调用关系。

### 核对依据

远端分支采用上表的 2026-12-04 快照。代码定位：`apps/api/src/routes/planner.ts`、`apps/api/src/services/planner.ts`、`apps/web/src/layouts/TripLayout.jsx`、`apps/web/src/lib/googleMaps.js`；接口与路由细节见 [api.md](api.md)、[routes.md](routes.md)。

远端代码：[Auth](https://github.com/zhenbi93/Jadoo/tree/cdbef9b)、[Mainpage](https://github.com/zhenbi93/Jadoo/tree/de6a7b9)、[Journal](https://github.com/zhenbi93/Jadoo/tree/492e52a)。
