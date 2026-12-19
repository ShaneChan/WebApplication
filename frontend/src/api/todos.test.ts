import { describe, expect, it, vi } from 'vitest'
import { createTodo, deleteTodo, getTodos, setTodoCompletion } from './todos'

const todo = {
  id: 1,
  title: '复习 EF Core',
  isCompleted: false,
  createdAt: '2026-11-18T12:30:00Z',
}

function mockResponse(response: Response) {
  return vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
}

describe('todos api client', () => {
  it('获取待办列表并发送标准请求头', async () => {
    mockResponse(Response.json([todo]))
    expect(await getTodos()).toEqual([todo])
    expect(fetch).toHaveBeenCalledWith(
      '/api/todos',
      expect.objectContaining({
        cache: 'no-store',
        signal: expect.any(AbortSignal),
        headers: { Accept: 'application/json' },
      }),
    )
  })

  it('新建待办发送 POST JSON 并校验返回体', async () => {
    mockResponse(Response.json(todo, { status: 201 }))
    expect(await createTodo('复习 EF Core')).toEqual(todo)
    expect(fetch).toHaveBeenCalledWith(
      '/api/todos',
      expect.objectContaining({
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '复习 EF Core' }),
      }),
    )
  })

  it('更新完成状态发送 PATCH 并要求 204', async () => {
    mockResponse(new Response(null, { status: 204 }))
    await expect(setTodoCompletion(1, true)).resolves.toBeUndefined()
    expect(fetch).toHaveBeenCalledWith(
      '/api/todos/1/completion',
      expect.objectContaining({
        method: 'PATCH',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ isCompleted: true }),
      }),
    )

    mockResponse(new Response(null, { status: 200 }))
    await expect(setTodoCompletion(1, false)).rejects.toThrow('没有收到更新确认')
  })

  it('删除待办发送 DELETE 并要求 204', async () => {
    mockResponse(new Response(null, { status: 204 }))
    await expect(deleteTodo(1)).resolves.toBeUndefined()
    expect(fetch).toHaveBeenCalledWith('/api/todos/1', expect.objectContaining({ method: 'DELETE' }))

    mockResponse(new Response(null, { status: 200 }))
    await expect(deleteTodo(1)).rejects.toThrow('没有收到删除确认')
  })

  it('正确映射 400 / 404 / 503 错误提示', async () => {
    mockResponse(new Response('Bad Request', { status: 400 }))
    await expect(createTodo('')).rejects.toThrow('待办请求参数无效')

    mockResponse(new Response('Not Found', { status: 404 }))
    await expect(deleteTodo(99)).rejects.toThrow('未找到待办或接口')

    mockResponse(new Response('Unavailable', { status: 503 }))
    await expect(getTodos()).rejects.toThrow('HTTP 503')
  })

  it('兼容大小写不同的 Content-Type 并拒绝 HTML 回退页', async () => {
    mockResponse(
      new Response(JSON.stringify([todo]), {
        headers: { 'Content-Type': 'Application/JSON; charset=utf-8' },
      }),
    )
    expect(await getTodos()).toEqual([todo])

    mockResponse(
      new Response('<html></html>', {
        headers: { 'Content-Type': 'text/html' },
      }),
    )
    await expect(getTodos()).rejects.toThrow('待办接口未返回 JSON')
  })

  it.each([
    {},
    [{ ...todo, id: 0 }],
    [{ ...todo, id: '1' }],
    [{ ...todo, title: 123 }],
    [{ ...todo, isCompleted: 'false' }],
    [{ ...todo, createdAt: 'not-a-date' }],
  ])('拒绝非法待办数据结构 %#', async (data) => {
    mockResponse(Response.json(data))
    await expect(getTodos()).rejects.toThrow('待办列表的数据格式不正确')
  })
})
