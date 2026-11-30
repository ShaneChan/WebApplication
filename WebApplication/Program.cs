using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration.Json;
using Scalar.AspNetCore;
using Serilog;
using WebApplication.Data;

// 完整配置加载前，先确保启动失败等早期异常能够输出到控制台。
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    var builder = Microsoft.AspNetCore.Builder.WebApplication.CreateBuilder(args);

    if (builder.Environment.IsDevelopment())
    {
        // 本地文件覆盖通用开发配置，但仍可由 User Secrets、环境变量和命令行覆盖。
        var sources = builder.Configuration.Sources;
        var developmentSettings = $"appsettings.{builder.Environment.EnvironmentName}.json";
        var index = sources.ToList().FindIndex(source =>
            source is JsonConfigurationSource json && json.Path == developmentSettings);
        sources.Insert(index + 1, new JsonConfigurationSource
        {
            FileProvider = builder.Environment.ContentRootFileProvider,
            Path = "appsettings.Development.local.json",
            Optional = true,
            ReloadOnChange = true
        });
    }

    // 相对日志路径以内容根目录为基准，不随启动命令所在目录变化。
    const string logPathKey = "Serilog:WriteTo:File:Args:path";
    var logPath = builder.Configuration[logPathKey];
    if (!string.IsNullOrWhiteSpace(logPath))
    {
        builder.Configuration[logPathKey] = Path.GetFullPath(logPath, builder.Environment.ContentRootPath);
    }

    builder.Services.AddSerilog((services, configuration) => configuration
        .ReadFrom.Configuration(builder.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext());

    // Add services to the container.
    // Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
    builder.Services.AddControllers();
    builder.Services.AddOpenApi();

    // 仅在待办请求或 EF 工具解析 DbContext 时要求配置数据库；天气接口不需要数据库。
    builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(
        builder.Configuration.GetConnectionString("TodoDatabase") is { } connectionString &&
        !string.IsNullOrWhiteSpace(connectionString)
            ? connectionString
            : throw new InvalidOperationException("请配置 ConnectionStrings:TodoDatabase。")));

    var app = builder.Build();
    app.Logger.LogInformation("Hello World!");

    // 每个请求生成一条包含方法、路径、状态码及耗时的结构化日志。
    app.UseSerilogRequestLogging();
    app.UseHttpsRedirection();

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi();
        app.MapScalarApiReference();
    }

    app.MapControllers();

    app.Run();
}
// EF Core 工具取得设计时服务后会主动中断启动，不应把这个信号记录为致命故障。
catch (Exception exception) when (exception is not HostAbortedException)
{
    Log.Fatal(exception, "应用意外终止");
    throw;
}
finally
{
    Log.CloseAndFlush();
}
