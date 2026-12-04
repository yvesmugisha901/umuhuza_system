import { useEffect, useState } from 'react'

const BASE = import.meta.env.VITE_API_URL ?? '/api/v1'

export class ApiError extends Error {
  constructor(status, code, message, details) { super(message); this.status = status; this.code = code; this.details = details }
}

let authLost = () => {}
export const setAuthLostHandler = fn => { authLost = fn }

function raw(path, init = {}) {
  const method = (init.method ?? 'GET').toUpperCase()
  // FormData must not get a JSON Content-Type: the browser sets the multipart boundary itself.
  const isForm = typeof FormData !== 'undefined' && init.body instanceof FormData
  const headers = { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...(init.headers || {}) }
  if (method !== 'GET') headers['X-UMC-Client'] = 'web' // the backend rejects writes without it
  return fetch(BASE + path, { ...init, method, headers, credentials: 'include' })
}

let refreshing = null
const refresh = () => (refreshing ??= raw('/auth/refresh', { method: 'POST' }).then(r => r.ok).finally(() => (refreshing = null)))

export async function api(path, init = {}) {
  let res = await raw(path, init)
  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (await refresh()) res = await raw(path, init)
    if (res.status === 401) authLost() // session is really gone -> back to the login page
  }
  if (res.status === 204) return undefined
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, body.code ?? 'UNKNOWN', body.message ?? 'Request failed', body.details)
  return body
}

export const post = (path, data) => api(path, { method: 'POST', body: data === undefined ? undefined : JSON.stringify(data) })
export const patch = (path, data) => api(path, { method: 'PATCH', body: JSON.stringify(data) })
export const put = (path, data) => api(path, { method: 'PUT', body: JSON.stringify(data) })

// Send a FormData body (file uploads).
export const postForm = (path, form) => api(path, { method: 'POST', body: form })

// Fetch a protected file with the session cookie and show it in a new tab.
export async function openFile(path) {
  const w = window.open('', '_blank') // open now so the popup blocker allows it
  try {
    let res = await raw(path)
    if (res.status === 401) { if (await refresh()) res = await raw(path); else authLost() }
    if (!res.ok) {
      const b = await res.json().catch(() => ({}))
      throw new ApiError(res.status, b.code ?? 'UNKNOWN', b.message ?? 'Request failed', b.details)
    }
    const url = URL.createObjectURL(await res.blob())
    if (w) w.location.href = url
    else { const a = document.createElement('a'); a.href = url; a.download = ''; a.click() }
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (e) { w?.close(); throw e }
}

export const qs = o => {
  const p = new URLSearchParams()
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== '' && p.set(k, String(v)))
  const s = p.toString()
  return s ? `?${s}` : ''
}

// Loads every page of a list endpoint ({ data, total }) or a plain { data } list.
export async function listAll(path) {
  const sep = path.includes('?') ? '&' : '?'
  let out = [], page = 1
  for (;;) {
    const r = await api(`${path}${sep}page=${page}&pageSize=100`)
    out = out.concat(r.data)
    if (!r.total || out.length >= r.total || !r.data.length) return out
    page++
  }
}

// const { data, error, loading, reload } = useFetch('/roles')
export function useFetch(path, deps = [path]) {
  const [s, setS] = useState({ data: null, error: null, loading: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    setS(x => ({ ...x, loading: true }))
    api(path).then(data => live && setS({ data, error: null, loading: false }))
      .catch(error => live && setS({ data: null, error, loading: false }))
    return () => { live = false }
  }, [...deps, n])
  return { ...s, reload: () => setN(x => x + 1) }
}