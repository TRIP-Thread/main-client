import axios from 'axios'

const defaultBaseUrl = import.meta.env.DEV ? 'http://localhost:8080/api/v1' : '/api/v1'

export default axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || defaultBaseUrl,
  withCredentials: true,
  timeout: 10_000,
})
