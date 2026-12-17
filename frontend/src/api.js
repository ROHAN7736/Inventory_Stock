import axios from 'axios'

const api = axios.create({ baseURL: 'http://localhost:8000/api/v1/' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access')
  if (token && !config.url.startsWith('auth/log')) config.headers.Authorization = `Bearer ${token}`
  return config
})

// On 401, get a new access token once and repeat the request
api.interceptors.response.use(null, async (error) => {
  const { config, response } = error
  const refresh = localStorage.getItem('refresh')
  if (response?.status !== 401 || config.retried || !refresh) throw error
  config.retried = true
  try {
    const { data } = await axios.post(`${api.defaults.baseURL}auth/refresh/`, { refresh })
    localStorage.setItem('access', data.access)
  } catch {
    localStorage.clear()
    window.location.href = '/'
    throw error
  }
  return api(config)
})

export const message = (e) => JSON.stringify(e.response?.data?.error?.details ?? e.message)
export default api
