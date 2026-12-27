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
- `src/components/FastLink.tsx`：移除 `startTransition` 包裹 `router.push`，避免 App Router 点击偶发丢失导航。
- `src/components/play/VideoLoadingOverlay.tsx`：加载遮罩层级为 `z-[35]`，避免遮挡顶部导航。
- `src/styles/artplayer-controls.css`：播放器使用 `isolation` 和 `translateZ(0)` 隔离堆叠/合成层，避免滚动时盖住顶部导航；不添加无效的控制栏底部 padding 覆盖。
- `src/lib/client-cache.ts`：缓存读取优先内存/localStorage，服务端缓存异步写入，减少首页缓存读写的 HTTP 阻塞。
- `src/app/HomeClient.tsx`：详情与即将上映请求去重（每个条目/页面只请求一次）；首屏加载遮罩最多展示 1.5 秒并按分区展示骨架；移除热门短剧为空时的全量重刷；修正 storageType 读取。
- `src/hooks/useWatchingUpdates.ts`：追番更新在页面空闲后执行，移除逐条重复 `/api/playrecords` 请求，复用共享播放记录查询。
- `src/hooks/usePlayRecordsQuery.ts`、`src/hooks/useContinueWatchingQueries.ts`、`src/hooks/useUserMenuQueries.ts`：播放记录与收藏复用同一 TanStack Query 缓存键，避免首页重复请求。
- `src/lib/shortdrama.client.ts`：短剧推荐缓存忽略历史遗留的空数组。

## 验证命令

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm exec jest --env=node --runInBand src/lib/__tests__/emby-playback.test.ts src/lib/__tests__/emby-route.test.ts src/lib/__tests__/emby.client.test.ts
```
