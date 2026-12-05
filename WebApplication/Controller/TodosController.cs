using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WebApplication.Data;
using WebApplication.Models;

namespace WebApplication.Controller;

[ApiController]
[Route("todos")]
public sealed class TodosController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public Task<TodoResponse[]> GetAll(CancellationToken cancellationToken) => db.Todos
        .AsNoTracking()
        .OrderByDescending(item => item.Id)
        .Select(item => new TodoResponse(item.Id, item.Title, item.IsCompleted, item.CreatedAt))
        .ToArrayAsync(cancellationToken);

    [HttpGet("{id:int}")]
    [ProducesResponseType<TodoResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TodoResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        var todo = await db.Todos.AsNoTracking().SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        return todo is null ? NotFound() : TodoResponse.From(todo);
    }

    [HttpPost]
    [ProducesResponseType<TodoResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TodoResponse>> Create(CreateTodoRequest request, CancellationToken cancellationToken)
    {
        var todo = new TodoItem { Title = request.Title.Trim() };
        db.Todos.Add(todo);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = todo.Id }, TodoResponse.From(todo));
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType<TodoResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TodoResponse>> Update(int id, UpdateTodoRequest request, CancellationToken cancellationToken)
    {
        var todo = await db.Todos.FindAsync([id], cancellationToken);
        if (todo is null)
        {
            return NotFound();
        }

        todo.Title = request.Title.Trim();
        todo.IsCompleted = request.IsCompleted;
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // 记录可能在查到后、保存前被另一个请求删除。
            return NotFound();
        }

        return TodoResponse.From(todo);
    }

    [HttpPatch("{id:int}/completion")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SetCompletion(int id, SetTodoCompletionRequest request, CancellationToken cancellationToken)
    {
        var updated = await db.Todos
            .Where(item => item.Id == id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.IsCompleted, request.IsCompleted), cancellationToken);
        return updated == 0 ? NotFound() : NoContent();
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var deleted = await db.Todos.Where(item => item.Id == id).ExecuteDeleteAsync(cancellationToken);
        return deleted == 0 ? NotFound() : NoContent();
    }
}
