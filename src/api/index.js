import { request, qs, asList, API_URL } from './client'

export const auth = {
  login: (username, password, expires_in) =>
    request('/auth/login', {
      method: 'POST',
      body: { username, password, ...(expires_in ? { expires_in } : {}) },
      auth: false,
      handle401: false,
    }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST', handle401: false }),
}

export const products = {
  list: (params, signal) => request(`/products${qs(params)}`, { signal }),
  categories: () => request('/products/categories'),
  get: (id) => request(`/products/${id}`, { raw: true }),
  patch: (id, body, etag) =>
    request(`/products/${id}`, { method: 'PATCH', body, headers: etag ? { 'If-Match': etag } : {} }),
  remove: (id) => request(`/products/${id}`, { method: 'DELETE' }),
}

export const cart = {
  get: async () => {
    // Backend contract: GET /cart -> {items:[{product_id,sku,name,price,quantity,line_total}], total, count}
    const data = await request('/cart')
    return { items: data?.items ?? [], total: data?.total ?? 0, count: data?.count ?? 0 }
  },
  add: (product_id, quantity) => request('/cart/items', { method: 'POST', body: { product_id, quantity } }),
  update: (id, quantity) => request(`/cart/items/${id}`, { method: 'PATCH', body: { quantity } }),
  remove: (id) => request(`/cart/items/${id}`, { method: 'DELETE' }),
  clear: () => request('/cart', { method: 'DELETE' }),
}

export const orders = {
  create: (body) => request('/orders', { method: 'POST', body }),
  list: async (params) => asList(await request(`/orders${qs(params)}`)),
  get: (id) => request(`/orders/${id}`),
  cancel: (id) => request(`/orders/${id}/cancel`, { method: 'POST' }),
  transition: (id, to) => request(`/orders/${id}/transition`, { method: 'POST', body: { to } }),
}

export const users = {
  list: async () => asList(await request('/users')).items,
  create: (body) => request('/users', { method: 'POST', body }),
  disable: (id) => request(`/users/${id}/disable`, { method: 'POST' }),
  enable: (id) => request(`/users/${id}/enable`, { method: 'POST' }),
}

export const admin = {
  getDefects: () => request('/admin/defects'),
  /** body: {enabled: bool, defects?: string[]} (omit defects = all). Returns {defects:[{name,enabled,description}]}. */
  setDefects: (enabled, defects) =>
    request('/admin/defects', { method: 'POST', body: { enabled, ...(defects ? { defects } : {}) } }),
  reset: () => request('/admin/reset', { method: 'POST' }),
}

export const files = {
  upload: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request('/upload', { method: 'POST', form })
  },
  list: async () => asList(await request('/upload')).items,
  url: (name) => `${API_URL}/download/${encodeURIComponent(name)}`,
}

export const jobs = {
  create: (type, duration_s) => request('/jobs', { method: 'POST', body: { type, duration_s } }),
  list: async () => asList(await request('/jobs')).items,
  cancel: (id) => request(`/jobs/${id}/cancel`, { method: 'POST' }),
}
