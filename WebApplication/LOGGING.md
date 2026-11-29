# Serilog 日志

项目通过 `Serilog.AspNetCore` 接入 Serilog，业务代码仍使用 .NET 的 `ILogger<T>`。同时输出到控制台与按天滚动的文件。

## 日志位置

默认路径是应用内容根目录下的 `bin/logs/app-.log`。启动代码会将配置中的相对路径转换为基于 `ContentRootPath` 的绝对路径，而不是直接依赖进程当前工作目录。

本地使用 `dotnet run --project WebApplication/WebApplication.csproj` 时，通常生成：

```text
WebApplication/bin/logs/app-20261114.log
```

日期由服务器本地时间决定。跨天后，在下一条日志写入时使用当天的新文件，不会每天定时创建空文件。

`bin/` 已加入 `.gitignore`，其下的日志和构建产物不会作为源代码提交。

`obj` 中间构建产物也位于 `bin/obj/`，由当前项目的 `Directory.Build.props` 提前配置 `BaseIntermediateOutputPath`；NuGet 还原文件随之使用该目录。正式编译输出仍位于 `bin/Debug/net11.0/` 等原有位置。

注意：删除整个 `bin` 会同时删除历史日志。生产环境如需长期保留日志，建议用环境变量指定独立的持久化目录。修改日志路径后，已运行的后端需要重启才能完整切换；仅移动文件夹不会改变旧进程记住的日志路径。

## 滚动与保留配置

配置在 `appsettings.json` 的 `Serilog:WriteTo:File:Args` 中：

| 配置 | 默认值 | 含义 |
|---|---|---|
| `path` | `bin/logs/app-.log` | 文件名模板，日期由文件 sink 添加 |
| `rollingInterval` | `Day` | 按服务器本地日期滚动 |
| `fileSizeLimitBytes` | `10485760` | 单个文件达到约 10 MB 后滚动 |
| `rollOnFileSizeLimit` | `true` | 达到大小限制后继续写入新分卷 |
| `retainedFileCountLimit` | `14` | 最多保留最近 14 个文件，包括分卷 |

分卷名称例如 `app-20261114_001.log`。保留的是 **14 个文件，不保证 14 天**；单日发生多个分卷时，覆盖的时间可能更短。大小限制不是逐字节硬上限，最后一条事件可能使文件略微超过限制。

生产环境可以将路径改成有写入权限的绝对路径；容器中如需持久保留文件，请将日志目录挂载到持久卷。支持环境变量覆盖，例如：

```text
Serilog__WriteTo__File__Args__path=/var/log/weather/app-.log
Serilog__WriteTo__File__Args__retainedFileCountLimit=30
Serilog__MinimumLevel__Default=Warning
```

## 文件与终端的级别显示

两种输出分别配置，日志筛选级别不变：

| 日志级别 | 终端 | 文件 |
|---|---|---|
| Verbose | `VRB` | `verbose` |
| Debug | `DBG` | `debug` |
| Information | `INF` | `info` |
| Warning | `WRN` | `warn` |
| Error | `ERR` | `error` |
| Fatal | `FTL` | `fatal` |

控制台仍使用原来的 `{Level:u3}` 模板。文件在 `Serilog:WriteTo:File:Args:formatter` 中使用 `Serilog.Expressions` 的表达式模板，将各日志级别显式映射为上表中的小写名称。时间、日志来源、消息、异常和文件滚动规则保持不变。

这里只修改显示名称，不会自动开启 Debug 日志。需要记录 Debug 时，将 `Serilog:MinimumLevel:Default` 改为 `Debug`；开发环境还需要同步修改 `appsettings.Development.json` 中的同名覆盖项。

新格式仅对后续写入的日志生效，不会改写既有日志文件里的历史内容。

## 记录业务日志

在 `Program.cs` 构建应用后：

```csharp
app.Logger.LogInformation("生成天气预报，条数：{Count}", 5);
```

在通过依赖注入创建的服务中：

```csharp
public class WeatherService(ILogger<WeatherService> logger)
{
    public void Generate()
    {
        logger.LogInformation("正在生成天气预报");
    }
}
```

使用消息模板参数，不要将密码、访问令牌等敏感信息写入日志。原有 `Console.WriteLine("Hello World!")` 已改用日志 API，并保留原消息。

日志级别由 `Serilog:MinimumLevel` 控制，原有的 `Logging` 配置已移除。默认级别是 `Information`，`Microsoft.AspNetCore` 分类为 `Warning`；开发配置保持 `Information`，其余规则继承通用配置。

## 请求与异常

- `UseSerilogRequestLogging()` 为每个经过它的 HTTP 请求记录方法、路径、状态码和耗时，不额外记录请求正文或认证头。
- 完整配置建立前，启动引导日志只写入控制台。
- 应用运行阶段的致命异常会记录后继续抛出，避免将启动失败误报为正常退出。
- 正常退出时执行 `Log.CloseAndFlush()`；强制终止或断电无法保证完成退出逻辑。

仅使用 HTTP 启动配置时，原有 `UseHttpsRedirection()` 可能产生“无法确定 HTTPS 端口”的警告。这不是 Serilog 故障，也不影响 HTTP 天气接口；需要 HTTPS 时请使用项目的 `https` 启动配置，生产反向代理则还需正确配置转发头和 HTTPS 终止。

## 验证范围

已使用 .NET 11 构建并启动真实应用，验证：

- 天气接口返回 5 条数据。
- 控制台与当天日志文件都包含应用日志，控制台没有重复输出。
- 请求状态码、耗时与正常停机日志写入文件。
- 临时缩小文件容量并设置保留 3 个文件后，产生日期分卷并只保留最近 3 个文件。

没有通过修改系统时钟或等待午夜来测试跨日切换；跨日滚动使用 Serilog File sink 的 `Day` 配置。
