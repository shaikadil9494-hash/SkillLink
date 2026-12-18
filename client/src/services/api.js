import axios from 'axios'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api'

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
})

export function getApiAssetUrl(path) {
  if (!path || /^[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith('//')) return path
  if (!/^https?:\/\//i.test(apiBaseUrl)) return path
  return new URL(path, new URL(apiBaseUrl).origin).toString()
}

export function getApiError(error) {
  const payload = error.response?.data
  if (payload?.errors?.length) {
    return payload.errors.map((item) => item.message).join('. ')
  }
  return payload?.message || 'Unable to reach SkillLink. Please try again.'
}

export default api
