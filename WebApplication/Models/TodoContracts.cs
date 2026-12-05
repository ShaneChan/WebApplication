using System.ComponentModel.DataAnnotations;

namespace WebApplication.Models;

public sealed class CreateTodoRequest
{
    [Required, StringLength(TodoItem.MaxTitleLength)]
    public string Title { get; init; } = string.Empty;
}

public sealed class UpdateTodoRequest
{
    [Required, StringLength(TodoItem.MaxTitleLength)]
    public string Title { get; init; } = string.Empty;

    public required bool IsCompleted { get; init; }
}

public sealed class SetTodoCompletionRequest
{
    public required bool IsCompleted { get; init; }
}

public sealed record TodoResponse(int Id, string Title, bool IsCompleted, DateTimeOffset CreatedAt)
{
    public static TodoResponse From(TodoItem item) => new(item.Id, item.Title, item.IsCompleted, item.CreatedAt);
}
