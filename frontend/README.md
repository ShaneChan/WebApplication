# Vue 天气与待办前端

Vue 3 + TypeScript + Vite，调用现有 ASP.NET Core .NET 11 天气和待办接口。

## 环境要求

- .NET 11 SDK。
- Node.js 22.18+（22.x），或 Node.js 24+。最低版本由 ESLint 的开发依赖决定。
- npm。
- 浏览器端到端测试使用本机已安装的 Microsoft Edge，无需下载 Playwright Chromium。

## 在 Rider 中点击启动

仓库提供共享运行配置 `.run/Vue 前端服务器.run.xml`，名称为 **Vue 前端服务器**，执行 `frontend/package.json` 中的 `npm run dev`。

1. 在 Rider 顶部运行配置下拉框选择 **Vue 前端服务器**，点击绿色运行按钮。
2. 或在 **View → Tool Windows → Services** 中选择 **Vue 前端服务器** 并运行。
3. 后端继续使用 **WebApplication: http**，前端访问 http://localhost:5173。
4. 使用 Rider 的停止按钮结束前端进程；退出 Claude Code 不会结束由 Rider 启动的服务。

若 Services 尚未显示该配置，在 Services 的添加菜单中选择 **Run Configuration Type → npm**（菜单名可能随版本变化）。本项目的本地 Services 配置已包含 npm 类型；共享运行配置也始终可以从顶部运行下拉框启动。运行配置使用项目 Node.js 解释器；若提示未配置，请在 Rider 的 JavaScript Runtime / Node.js 设置中选择本机 Node.js。

## 本地运行

下面命令均从仓库根目录执行。

首次安装前端依赖：

```bash
npm --prefix frontend ci
```

终端一：启动后端。如果 Rider 已启动同一地址的后端，不要重复启动。

```bash
dotnet run --project WebApplication/WebApplication.csproj --launch-profile http
```

终端二：启动前端。

```bash
npm --prefix frontend run dev
```

访问 http://localhost:5173 可查看五天天气。点击顶部「待办事项」或直接访问 http://localhost:5173/todos，可查看、新增、勾选和删除待办。删除会先要求确认。待办使用现有 PostgreSQL 数据库，需要先完成后端的连接配置和迁移，见 `../WebApplication/TODOS.md`。

浏览器请求 `/api/todos`，由同一套 Vite 代理转发到后端 `/todos`。新增、勾选和删除在服务器确认成功后更新列表。切回待办页时会重新读取列表，若操作仍在进行则等待该操作完成。列表加载与保存的错误分别显示，刷新列表不会清除保存失败的提示或未提交的输入。

## 请求是怎样到达后端的？

1. 页面调用 `src/api/weather.ts` 中的 `getWeatherForecast()`。
2. 浏览器请求当前前端站点的 `/api/weatherforecast`。
3. `vite.config.ts` 的开发代理将请求转发到 `http://localhost:5185/weatherforecast`。
4. ASP.NET Core 返回 JSON，Vue 更新表格。

代理会移除 `/api` 前缀，因此后端现有路由不需要修改。浏览器只访问前端同源地址，不需要额外开放后端 CORS。

后端返回的结构：

```ts
interface WeatherForecast {
  date: string          // YYYY-MM-DD，服务器生成的日期
  temperatureC: number
  temperatureF: number // 直接展示后端计算结果，不在前端重复计算
  summary: string | null
}
```

页面包含加载状态、10 秒请求超时、错误提示和重试；刷新失败时会保留上次成功的数据，并明确提示。天气是随机示例数据，并非真实天气。

如果修改后端端口，请同步修改 `vite.config.ts` 的代理目标和 `playwright.config.ts` 的后端地址。

## 构建与测试

```bash
# ESLint 静态检查和 Prettier 格式检查
npm --prefix frontend run lint
npm --prefix frontend run format:check

# 需要自动格式化源码、测试和配置文件时运行
npm --prefix frontend run format

# TypeScript / Vue 类型检查，并生成 frontend/dist
npm --prefix frontend run build

# API 客户端单元测试
npm --prefix frontend test

# Edge 浏览器测试：桌面 + 移动尺寸模拟
npm --prefix frontend run test:e2e
```

浏览器测试通过 `channel: 'msedge'` 使用系统 Edge，不执行 `playwright install chromium`。移动场景是在桌面 Edge 中模拟移动设备，并非真机测试。

浏览器测试会按需启动前后端服务；本地默认可复用已运行的服务。天气正常流程请求真实后端。待办浏览器用例通过请求拦截提供独立测试数据，不写入你的 PostgreSQL；同时验证错误提示和重试行为。

## 文件入口

- `src/App.vue`：导航和页面入口。
- `src/pages/WeatherPage.vue`：天气页面、加载和刷新逻辑。
- `src/pages/TodoPage.vue` 组合待办页面，负责激活时刷新和展示反馈。
- `src/components/todo/` 下的 `TodoForm.vue` 管理输入草稿，`TodoList.vue` 管理列表和删除后的焦点，`TodoItem.vue` 展示单条待办及其操作。
- `src/composables/useTodos.ts` 管理待办数据、请求状态、完成数量和错误。
- `src/composables/useNotice.ts` 管理成功提示的计时和切页后的补播。
- `src/api/todos.ts`：待办接口调用。
- `src/api/weather.ts`：天气接口类型、请求、超时与响应结构检查。
- `src/style.css`：响应式样式及深色模式。
- `vite.config.ts`：开发端口与 API 代理。
- `src/api/*.test.ts` 覆盖天气和待办接口客户端。
- `e2e/`：天气和待办浏览器测试。

## 部署注意

`server.proxy` 只用于 Vite 开发服务器，不会随 `dist` 自动发布，`vite preview` 也不提供这里的 API 代理。

正式部署时，Web 服务器需要将 `/api/` 请求转发给后端并移除前缀，例如 `/api/todos` 对应后端 `/todos`。除 API 和静态资源外，页面路径（例如 `/todos`）需回退到前端的 `index.html`，才能直接打开链接或刷新页面。
