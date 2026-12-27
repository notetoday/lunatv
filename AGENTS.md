# AGENTS.md

## 上游同步约定

- 上游仓库：`https://github.com/SzeMeng76/LunaTV`
- 当前已同步到上游 `main` 的 `f3c4bd06`（版本号 6.6.5）。
- 本地历史为压缩后的单提交历史，与上游无共同祖先；同步上游时不要直接 `git merge`，应基于上次同步的上游基线提交生成 diff 再应用到本地，避免冲突和覆盖本地定制。
## 本地功能保护

- 每次上游同步都必须完整保留本地新增加的功能与定制，不得覆盖、回退或间接破坏；该要求适用于所有本地改动，不仅限于下方列出的文件。
- 新增本地功能或定制时，应同步更新本文件的本地定制清单。
- 同步前先对比本地与上游基线，识别全部本地差异；同步后逐项确认本地差异仍然存在且行为未被改变。
- 上游同步默认只接受明确需要的修复与依赖更新，保留本地定制优先。
- 不得影响用户注册、登录、OIDC、Telegram、邀请码、用户管理等认证相关功能；上游变更涉及这些模块时必须逐项核对。

### 当前本地定制清单

- `src/app/api/ai-recommend/route.ts`：AI 请求 120 秒超时；无法解析响应时返回明确错误提示。
- `src/components/FastLink.tsx`：移除 `startTransition` 包裹 `router.push`，避免 App Router 点击偶发丢失导航；hover/focus 时按需 `router.prefetch`（省流量/慢网跳过）；点击时派发导航开始事件。
- `src/components/play/VideoLoadingOverlay.tsx`：加载遮罩层级为 `z-[35]`，避免遮挡顶部导航。
- `src/styles/artplayer-controls.css`：播放器使用 `isolation` 和 `translateZ(0)` 隔离堆叠/合成层，避免滚动时盖住顶部导航；不添加无效的控制栏底部 padding 覆盖。
- `src/lib/client-cache.ts`：缓存读取优先内存/localStorage，服务端缓存异步写入，减少首页缓存读写的 HTTP 阻塞；localStorage 模式下跳过无效的服务端缓存请求。
- `src/app/HomeClient.tsx`：详情与即将上映请求去重（每个条目/页面只请求一次）；移除首屏加载遮罩并按分区展示骨架；移除热门短剧为空时的全量重刷；修正 storageType 读取。
- `src/components/RouteProgress.tsx`、`src/lib/navigation-events.ts`、`src/components/RouteLoadingSkeleton.tsx`、`src/app/{search,douban,shortdrama,source-browser,release-calendar,live,emby,play-stats}/loading.tsx`：导航顶部进度条与路由级骨架屏，提供即时跳转反馈。
- `src/components/RouteWarmup.tsx`：空闲预热路由补充搜索、动漫、综艺、即将上映。
- `src/lib/storage-mode.ts`、`src/lib/db.client.ts`、`src/hooks/useFavoritesQuery.ts`、`src/hooks/useRemindersQuery.ts`、`src/hooks/usePlayRecordsQuery.ts`、`src/hooks/useWatchingUpdates.ts`、`src/hooks/usePlayStatsQueries.ts`、`src/components/SessionTracker.tsx`、`src/app/login/page.tsx`：localStorage 模式直接读取本地数据，跳过无意义的收藏/提醒/播放记录/统计 API 请求；追番更新复用共享提醒查询。
- `src/app/api/image-proxy/route.ts`：进程内 LRU 缓存（30 分钟、最多 300 条/32MB，单图上限 2MB）与并发请求去重，保持原有 SSRF 校验、超时与缓存响应头。
- `src/lib/image-load-queue.ts`、`src/hooks/useQueuedImage.ts`、`src/components/VideoCard.tsx`、`src/components/ShortDramaCard.tsx`：客户端图片加载队列（最多 3 个并发，高优先级优先），避免海报请求占满同源连接阻塞导航 RSC。
- `src/app/douban/page.tsx`、`src/app/shortdrama/page.tsx`、`src/app/search/page.tsx`：列表/搜索查询 `staleTime` 提升至 5 分钟并延长 `gcTime`，减少返回页面重复请求。
- `src/components/HeroBanner.tsx`：背景图 `quality` 由 100 调整为 85，降低首屏图片体积。
- `src/hooks/useWatchingUpdates.ts`：追番更新在页面空闲后执行，移除逐条重复 `/api/playrecords` 请求，复用共享播放记录查询。
- `src/hooks/usePlayRecordsQuery.ts`、`src/hooks/useContinueWatchingQueries.ts`、`src/hooks/useUserMenuQueries.ts`：播放记录与收藏复用同一 TanStack Query 缓存键，避免首页重复请求。
- `src/hooks/useFavoritesQuery.ts`、`src/hooks/useRemindersQuery.ts`：收藏/提醒状态检查复用共享列表查询，避免每张卡片重复请求 `/api/favorites` 和 `/api/reminders`。
- `src/lib/shortdrama.client.ts`：短剧推荐缓存忽略历史遗留的空数组。
- `src/components/ShortDramaCard.tsx`：移除每张卡片请求 `/api/shortdrama/parse` 获取集数；集数缓存值为 `0` 时视为有效缓存，避免重复请求解析接口；`tyyswimg3.com` 封面直连并在失败时回退图片代理；图片使用 `fetchPriority` 与 `decoding='async'`。
- `src/lib/release-calendar-scraper.ts`、`src/app/api/release-calendar/route.ts`：即将上映数据增加 8 小时进程内缓存与并发请求去重，4 个页面并发抓取，支持 `refresh` 强制刷新。
- `src/components/VideoCard.tsx`：卡片图片增加 `fetchPriority`（首屏高优先级，其余低优先级）与 `decoding='async'`。
- `src/app/douban/page.tsx`、`src/app/shortdrama/page.tsx`：仅首屏前 6 张卡片使用高优先级图片加载，避免大量图片并发占用同源连接。

## 验证命令

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm exec jest --env=node --runInBand src/lib/__tests__/emby-playback.test.ts src/lib/__tests__/emby-route.test.ts src/lib/__tests__/emby.client.test.ts
```

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
