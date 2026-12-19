export interface Todo {
  id: number
  title: string
  isCompleted: boolean
  createdAt: string
}

const basePath = '/api/todos'

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
    headers: { Accept: 'application/json', ...init?.headers },
  })

  if (!response.ok) {
    if (response.status === 400) throw new Error('待办请求参数无效，请检查后重试。')
    if (response.status === 404) throw new Error('未找到待办或接口，请确认后端已启动，然后刷新列表。')
    throw new Error(`待办接口请求失败（HTTP ${response.status}），请检查后端和数据库连接。`)
  }
  return response
}

async function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error('待办接口未返回 JSON，请检查 API 代理配置。')
  }
  return response.json()
}

function isTodo(value: unknown): value is Todo {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'number' &&
    Number.isSafeInteger(item.id) &&
    item.id > 0 &&
    typeof item.title === 'string' &&
    typeof item.isCompleted === 'boolean' &&
    typeof item.createdAt === 'string' &&
    Number.isFinite(Date.parse(item.createdAt))
  )
}

export async function getTodos(): Promise<Todo[]> {
  const data = await readJson(await request(basePath))
  if (!Array.isArray(data) || !data.every(isTodo)) throw new Error('待办列表的数据格式不正确。')
  return data
}

export async function createTodo(title: string): Promise<Todo> {
  const data = await readJson(
    await request(basePath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    }),
  )
  if (!isTodo(data)) throw new Error('新建待办的响应格式不正确，请先刷新列表。')
  return data
}

export async function setTodoCompletion(id: number, isCompleted: boolean): Promise<void> {
  const response = await request(`${basePath}/${id}/completion`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isCompleted }),
  })
  if (response.status !== 204) throw new Error('没有收到更新确认，请先刷新列表。')
}

export async function deleteTodo(id: number): Promise<void> {
  const response = await request(`${basePath}/${id}`, { method: 'DELETE' })
  if (response.status !== 204) throw new Error('没有收到删除确认，请先刷新列表。')
}
