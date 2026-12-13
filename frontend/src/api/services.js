import api from './client'

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.user),
}

export const ticketApi = {
  list: (params) => api.get('/tickets', { params }).then((r) => r.data),
  stats: () => api.get('/tickets/stats').then((r) => r.data),
  get: (id) => api.get(`/tickets/${id}`).then((r) => r.data),
  create: (data) => api.post('/tickets', data).then((r) => r.data.ticket),
  update: (id, data) => api.patch(`/tickets/${id}`, data).then((r) => r.data.ticket),
  assign: (id, agentId) => api.patch(`/tickets/${id}/assign`, { agentId }).then((r) => r.data.ticket),
  comment: (id, message, isInternal = false) =>
    api.post(`/tickets/${id}/comments`, { message, isInternal }).then((r) => r.data.comment),
  feedback: (id, rating, comment) => api.post(`/tickets/${id}/feedback`, { rating, comment }).then((r) => r.data.ticket),
  reopen: (id, reason) => api.post(`/tickets/${id}/reopen`, { reason }).then((r) => r.data.ticket),
  upload: (id, files) => {
    const form = new FormData()
    files.forEach((f) => form.append('files', f))
    return api.post(`/tickets/${id}/attachments`, form).then((r) => r.data.ticket)
  },
  download: async (id, attachment) => {
    const res = await api.get(`/tickets/${id}/attachments/${attachment._id}`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = attachment.originalName
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  },
}

export const userApi = {
  list: (params) => api.get('/users', { params }).then((r) => r.data.users),
  agents: () => api.get('/users/agents').then((r) => r.data.users),
  create: (data) => api.post('/users', data).then((r) => r.data.user),
  update: (id, data) => api.patch(`/users/${id}`, data).then((r) => r.data.user),
}

export const lookupApi = {
  categories: (activeOnly = false) =>
    api.get('/categories', { params: activeOnly ? { active: 'true' } : {} }).then((r) => r.data.categories),
  createCategory: (data) => api.post('/categories', data).then((r) => r.data.category),
  updateCategory: (id, data) => api.patch(`/categories/${id}`, data).then((r) => r.data.category),
  departments: () => api.get('/departments').then((r) => r.data.departments),
  createDepartment: (data) => api.post('/departments', data).then((r) => r.data.department),
  updateDepartment: (id, data) => api.patch(`/departments/${id}`, data).then((r) => r.data.department),
}

export const notificationApi = {
  list: () => api.get('/notifications').then((r) => r.data),
  read: (id) => api.patch(`/notifications/${id}/read`),
  readAll: () => api.patch('/notifications/read-all'),
}

export const reportApi = {
  get: (params) => api.get('/reports', { params }).then((r) => r.data),
}
