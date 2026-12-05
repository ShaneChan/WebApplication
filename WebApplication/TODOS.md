# 待办事项：PostgreSQL + EF Core

待办接口由 `TodosController` 提供。`AppDbContext` 通过 Npgsql 连接 PostgreSQL，`CreateTodos` 迁移创建 `todos` 表。现有天气接口不依赖数据库，Vue 天气页面也不需要修改。

## 本地启动

1. 在本机 PostgreSQL 中准备一个专用于这个项目的空数据库，例如 `web_todos`。可在 Rider 的 Database 工具窗口创建。用于执行迁移的角色需要有创建表的权限；不要将迁移执行在不确定用途的数据库上。
2. 在 `WebApplication/appsettings.Development.local.json` 中配置开发环境连接字符串，替换以下示例中的用户名、密码和数据库名。这个明文配置文件由 Git 忽略，不会随构建或发布产物分发，也只在 `Development` 环境读取。

   ```json
   {
     "ConnectionStrings": {
       "TodoDatabase": "Host=127.0.0.1;Port=5432;Database=web_todos;Username=你的用户名;Password=你的密码"
     }
   }
   ```

   也可使用 .NET User Secrets。配置优先级从低到高为：开发环境配置、本地文件、User Secrets、环境变量、命令行。

3. 还原仓库指定版本的 EF 工具，再执行迁移。第二条命令将实际修改连接字符串所指的数据库。

   ```bash
   dotnet tool restore
   dotnet ef database update --project WebApplication --startup-project WebApplication -- --environment Development
   ```

4. 在 Rider 启动或重启 **WebApplication: http**，打开 <http://localhost:5185/scalar/v1>，在 `Todos` 分组中使用 **Test Request → Send**。无需启动 Vue。也可以直接运行 `WebApplication.http` 中的请求；创建后把返回的 `id` 填到 `TodoId`。

应用启动时不会自动建库或执行迁移。没有配置连接字符串时，天气接口仍可运行，但不能调用需要数据库的待办接口。生产部署时通过运行环境的密钥管理注入 `ConnectionStrings__TodoDatabase`，并单独执行受控迁移。

## 接口

| 请求 | 请求体 | 成功响应 |
|---|---|---|
| `GET /todos` | 无 | `200`，按 ID 倒序排列的列表，无记录时返回 `[]` |
| `GET /todos/{id}` | 无 | `200`，一条待办 |
| `POST /todos` | `{"title":"学习 EF Core"}` | `201`，新记录，`Location` 指向查询地址 |
| `PUT /todos/{id}` | `{"title":"复习 EF Core","isCompleted":true}` | `200`，更新后的记录 |
| `PATCH /todos/{id}/completion` | `{"isCompleted":true}` | `204`，只更新完成状态 |
| `DELETE /todos/{id}` | 无 | `204`，无响应体 |

待办返回 `id`、`title`、`isCompleted` 和 UTC 创建时间 `createdAt`。标题不能留空，原始输入最长 200 字符，保存前会去掉首尾空白。新建时默认未完成。`PUT` 必须提供标题和完成状态，`PATCH` 只需要完成状态。无效请求返回 `400`。按 ID 查、改、删时记录不存在返回 `404`。

这是本地学习用的 CRUD，暂未加入登录或用户级数据隔离，不要直接对公网开放写接口。列表暂未分页。
