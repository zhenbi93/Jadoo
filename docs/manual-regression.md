# Map event planner 与 Daily Itinerary 手动回归验收

适用分支：`feature/map-event-planner-itinerary`。建议用 Chrome/Edge，完整一轮约 25–35 分钟。先完成 1–9，再做错误/窄屏检查。测试事件统一使用 `QA-` 前缀，便于清理；不要删除原有已到访的演示事件。

## 启动与基线

在 Jadoo 根目录检查：

```sh
git branch --show-current
npm run db:local:status
```

预期分支正确，`jadoo`、`jadoo_test` 都 connected。若数据库未启动，在普通终端运行 `npm run db:local` 并保持窗口开启。另一个终端启动：

```sh
npm run dev
```

若出现 watcher IPC/文件监听限制，改用 `JADOO_POLLING=1 npm run dev:plain`。修改服务端代码或环境文件后重启服务。已有数据库不需要重新 seed；`npm run db:seed` 会重置演示账号数据。

打开 [登录页](http://127.0.0.1:5173/login)，使用 `alex@example.com` / `jadoo-demo-2027`。My trips 尚是占位页，请直接打开以下入口：

- [Day 2 日程](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/itinerary/2027-06-13)
- [Explore（Day 3 新增上下文）](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/explore?date=2027-06-14)
- [Day 2 费用](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/expenses?date=2027-06-13)
- [回忆板](http://127.0.0.1:5173/trips/0f9a2c44-1b3d-4e5f-8a6b-7c8d9e0f1a2b/memories)

未修改过的演示基线：旅行 12–16 June 2027；Day 2 有 4 个计划事件；费用预估 €48、实付 €55、差额 +€7；回忆板 3 个已到访地点、3 张照片。若本机已有自己的改动，先记下实际基线，以相对变化验收，不要为匹配数字重置数据。

可以打开 DevTools → Network → Fetch/XHR 并保留请求记录。下表的“调用检查”是可选的，但有助于检查页面是否只改了显示、是否重复新增/收费计算。Google 默认语言已统一为英文；地点专名可能保留当地拼写，距离与时间不要求与原型固定值相同。完整刷新后测试，已有中文事件名称需手动改名。

## 主要流程（按顺序）

| 编号 | 手动操作 | 预期结果与调用检查 |
| --- | --- | --- |
| 1 基线与默认日期 | 从裸 `/itinerary` 进入，再点 Day 2、Day 3、Unscheduled；刷新 Day 3。 | 当前时间不在旅行内时，裸 URL replace 到 12 June；日期标签和 URL 一致。Day 3 原为空日；未安排不含临时到访 Gelato。刷新仍停在所选日期。只有 GET，没有路线 POST。 |
| 2 搜索与取消 | Day 3 点 Add event；搜索 `Trevi Fountain, Rome`，选结果。改名称为 `QA-Trevi`，暂不保存。点 Cancel，先 Keep editing，再 Cancel → Discard draft。 | URL 带 `date=2027-06-14`；表单默认 Day 3，四类分类可选。第一次保留输入，第二次草稿消失。搜索/选择/取消不出现 `/api/trips/.../events` POST；刷新后无 QA 事件。 |
| 3 名称/金额/保存 | 再搜索并选择该地点。名称 `QA-Trevi`、备注 `QA note`、金额 `10.10`，保存。然后修改名称为 `QA-Trevi edited`，金额 `12.34`，Save changes。 | 首次只产生一次事件 POST，金额为 1010 分；修改使用 PATCH，金额 1234 分。侧栏/保存地点按钮名称同步，没有第二个重复事件。刷新仍能从 `?event=` 恢复。地点自身名称没有被自定义事件名称覆盖。 |
| 4 落针/免费/未知 | Drop a pin，在附近地图上点一个位置；名称 `QA-Pin`、金额 `0`、安排 Day 3 并保存。再落一点，名称 `QA-Later`、金额留空、选择 Keep unscheduled 并保存。 | 落针默认描述明确为 Coordinates，可自行改写；不伪造地址。`QA-Pin` 预估 €0，`QA-Later` 为 Unknown。后者只在 Unscheduled，不混入 Day 3。前三个 QA 事件没有实际到访/照片记录。 |
| 5 日程联动与排序 | 从 QA-Trevi 的 View itinerary 进入，关闭自动打开的详情。Day 3 应有 QA-Trevi edited、QA-Pin。再从 Add event 新增 `QA-Third`，预估 `1`，仍安排 Day 3。将第三站拖到第一站，再用 Down 移一次，刷新。 | 新增入口一直保留 Day 3；列表和地图编号同序。PUT `/days/2027-06-14/order` 包含这一天的全部 ID，一次一个。刷新后顺序保留，预估总计 €13.34。排序只保存顺序，不自动 POST 路线。 |
| 6 路线与缓存 | Day 3 点 Update route 一次；成功后刷新。再用 Up/Down 改顺序，不点 Update route；最后再更新一次。 | 至少两站时按钮可用；计算中显示 Updating 且按钮禁用。成功后有道路折线、距离/驾驶耗时和最新状态；刷新只读 GET 缓存。重排后旧折线变淡并提示过期；手动更新后恢复最新。每次明确点击只发一个路线 POST，事件次序不被 Google 自动优化。若选择的位置不可驾车到达，应该显示可重试错误，事件仍保留。 |
| 7 跨日/未安排 | 将 QA-Pin 从 Day 3 Move day 到 Day 4，刷新两天。再将 QA-Pin 移至 Unscheduled。给 QA-Later 选择 Day 4。 | 原日减少、目标日末尾追加；未安排计数更新，刷新保留。Day 4 只有一站时提示需要至少两站，未安排没有路线计算按钮。路线过期/不足站点状态跟随当前列表。 |
| 8 旅行日期 | Edit travel dates，将结束日延长到 17 June。把 QA-Third 移至 17 June，切到该日。再缩短结束日回 16 June。 | 标题和标签立即变为 6 天、再变回 5 天。缩短后提示移动数量，QA-Third 进入 Unscheduled；当前失效日期 URL replace 到第一天。回忆和实付记录不变。结束日期等于或早于开始日时，显示错误，不保存。 |
| 9 展示页与实际记录 | 看 Whole trip 费用，再看 Day 2 费用；打开 Memories，再进 Colosseum 的 Event & gallery，返回。 | 新 QA 计划增加预估，不增加实付、不增加回忆。Day 2 仍为原基线 €48/€55；原照片、感想、实付、费用明细都保留。Journal 链接可带日期和 event，但 Journal 写入仍是已有占位功能，不属于本轮交付。 |
| 10 删除及替代操作 | 打开 QA-Later 详情 → Delete event，先选 Keep it in Unscheduled instead；然后重新删除它并确认。 | 替代操作只是 PATCH 日期为 null，事件仍存在。确认删除前明确说明级联范围；确认后事件消失、未安排/费用汇总同步，刷新也不再出现。只对自己新增的 QA 事件执行删除。 |

## 导航、错误与可用性

| 编号 | 手动操作 | 预期结果 |
| --- | --- | --- |
| 11 草稿保护 | 在 Explore 的已有 QA 事件改名但不保存，依次尝试选另一个事件、Open event details、切 Itinerary、Edit travel dates、Log out。每次先 Keep editing；选其中一次 Discard。再从 Itinerary 打开详情 → Edit event，改备注后点击浏览器 Back，先保留，再 Back → 丢弃。 | Keep 保留全部草稿；Discard 后确实恢复保存值/离开当前表单，不能残留旧草稿或写入数据库。日期编辑和退出登录在确认之前不执行。详情编辑也有 Back 保护，丢弃后能返回，不能被循环拦截。刷新/关闭标签使用浏览器自身的离开提示。 |
| 12 离线恢复 | 在已加载且有四站的 Day 2 用 DevTools Network 设 Offline，点击一个 Up/Down；再点 Update route。随后恢复 Online，刷新。 | 排序/路线报错但保留已加载的事件列表，不显示为空日，不声称保存成功。上次路线缓存仍在。恢复后数据库顺序与离线前相同。刷新后能继续操作；请恢复 Online 再测试其他项目。 |
| 13 窄屏与键盘 | 切到约 390px 宽。滚动页签、日期标签，打开详情、编辑和日期弹窗；用 Tab/Shift+Tab、Escape，以及 Up/Down 排序。 | 两栏变为纵向；无整页横向溢出，表单/保存按钮可达。弹窗内可滚动、焦点不落到背景；Escape 关闭或询问丢弃，关闭后焦点回入口。触屏无需拖拽也可排序。 |
| 14 非法链接/登录 | 打开越界日程 `/itinerary/2027-06-30`；Explore 加 `?event=00000000-0000-4000-8000-000000000000`；退出后重新打开受保护页面。 | 明确日期或事件错误，不显示其他事件冒充；未登录跳到登录页，登录后返回内部目标。不要把已有 My trips/Register/Journal 占位页误判为本轮新增缺陷。 |

并发路由 `409`、较旧计算不能覆盖新缓存、跨用户权限、删除级联已由真实 API 联动测试覆盖，不要求手工反复制造网络时序。若要抽查，可在标签 A 计算路线期间用标签 B 修改该日；A 应拒绝旧计算，并重取当前日程。

## 清理与记录

将旅行日期恢复为 12–16 June。只删除 `QA-` 开头的测试事件；检查 Day 2、Whole trip 费用和回忆回到记录的基线。若重排过原演示事件，手动恢复原顺序：Colosseum → Lunch in Trastevere → Pantheon → Sunset by the Tiber。

记录：浏览器/窗口宽度、失败编号、操作前后 URL、出现的文字、失败请求的路径/状态码。不要附带 API key、Cookie 或 Authorization。
