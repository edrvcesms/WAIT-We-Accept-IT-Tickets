import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios'

export const API_BASE = import.meta.env.VITE_API_URL?.trim() || '/api/v1'

type ApiRequestOptions = {
  method?: string
  headers?: Record<string, string>
  body?: BodyInit | null
  signal?: AbortSignal
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function responseMessage(data: unknown): string | undefined {
  if (typeof data !== 'object' || data === null || !('message' in data)) return undefined

  const { message } = data
  if ('errors' in data && typeof data.errors === 'object' && data.errors !== null) {
    const validationMessages = Object.values(data.errors).flatMap((value) => {
      if (typeof value === 'string') return [value]
      return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
    })
    if (validationMessages.length) return [...new Set(validationMessages)].join(' ')
  }

  return typeof message === 'string' ? message : undefined
}

function toApiError(reason: unknown, fallback: string, data?: unknown): Error {
  if (!axios.isAxiosError(reason)) {
    return reason instanceof Error ? reason : new Error(fallback)
  }

  if (!reason.response) return reason

  const responseData = data === undefined ? reason.response.data : data
  return new ApiError(
    responseMessage(responseData) ?? `${fallback} (HTTP ${reason.response.status}).`,
    reason.response.status,
  )
}

export const createApiClient = (axiosInstance: AxiosInstance) => {
  const request = async <T = unknown>(config: AxiosRequestConfig): Promise<T> => {
    try {
      const response = await axiosInstance.request<T>(config)
      return response.data
    } catch (reason) {
      throw toApiError(reason, 'The request could not be completed.')
    }
  }

  return {
    request: async <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> =>
      request<T>({ ...config, url }),
    get: async <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> =>
      request<T>({ ...config, url, method: 'GET' }),
    post: async <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> =>
      request<T>({ ...config, url, method: 'POST', data }),
    put: async <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> =>
      request<T>({ ...config, url, method: 'PUT', data }),
    patch: async <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> =>
      request<T>({ ...config, url, method: 'PATCH', data }),
    delete: async <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> =>
      request<T>({ ...config, url, method: 'DELETE' }),
  }
}

const axiosInstance = axios.create({
  baseURL: API_BASE,
  headers: { Accept: 'application/json' },
})
const client = createApiClient(axiosInstance)

async function parseErrorBlob(data: unknown): Promise<unknown> {
  if (!(data instanceof Blob)) return data

  const text = await data.text()
  if (!text) return null

  try {
    return JSON.parse(text) as unknown
  } catch (reason) {
    if (reason instanceof SyntaxError) return null
    throw reason
  }
}

export async function api<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers }
  if (typeof options.body === 'string') {
    headers['Content-Type'] ??= 'application/json'
  }

  const config = {
    headers,
    signal: options.signal,
  }

  switch ((options.method ?? 'GET').toUpperCase()) {
    case 'GET':
      return client.get<T>(path, config)
    case 'POST':
      return client.post<T>(path, options.body, config)
    case 'PUT':
      return client.put<T>(path, options.body, config)
    case 'PATCH':
      return client.patch<T>(path, options.body, config)
    case 'DELETE':
      return client.delete<T>(path, config)
    default:
      return client.request<T>(path, { ...config, method: options.method, data: options.body })
  }
}

export async function downloadFile(path: string, token: string, filename: string): Promise<void> {
  let response
  try {
    response = await axiosInstance.get<Blob>(path, {
      headers: {
        Accept: 'application/octet-stream',
        Authorization: `Bearer ${token}`,
      },
      responseType: 'blob',
    })
  } catch (reason) {
    const data = axios.isAxiosError(reason) && reason.response
      ? await parseErrorBlob(reason.response.data)
      : undefined
    throw toApiError(reason, 'The file could not be downloaded.', data)
  }

  const objectUrl = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}
