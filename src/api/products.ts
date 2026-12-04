import { api } from './client.ts'
import type { JsonApiResponse, JsonApiListResponse, Product } from './types.ts'

export const productsApi = {
  list: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString()
    return api.get<JsonApiListResponse<Product>>(`/products${qs ? '?' + qs : ''}`)
  },
  get: (id: string) => api.get<JsonApiResponse<Product>>(`/products/${id}`),
  create: (attrs: { name: string; description?: string }) =>
    api.post<JsonApiResponse<Product>>('/products', {
      data: { type: 'product', attributes: attrs },
    }),
  update: (id: string, attrs: Partial<{ name: string; description: string }>) =>
    api.patch<JsonApiResponse<Product>>(`/products/${id}`, {
      data: { type: 'product', id, attributes: attrs },
    }),
  delete: (id: string) => api.delete<null>(`/products/${id}`),
}
