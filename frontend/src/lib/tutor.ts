import { scoped } from './profile'
import { ApiError } from './api'

export const browserEdition = import.meta.env.MODE === 'browser'
export function tutorActive() {
  if (!browserEdition) return true
  try { return localStorage.getItem(scoped('hoc-trung.tutor')) === 'on' } catch { return false }
}
export async function tutor<T>(action:string,payload?:unknown):Promise<T> {
  const response=await fetch('/api/tutor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,payload})})
    .catch(()=>{ throw new ApiError(0,'Chưa kết nối được với gia sư. Hãy kiểm tra mạng.') })
  const result=await response.json().catch(()=>null)
  if(response.status===401 || typeof result?.enabled === 'boolean') {
    try { localStorage.setItem(scoped('hoc-trung.tutor'),result?.enabled ? 'on':'off') } catch { /* Private mode */ }
  }
  if(!response.ok || !result) throw new ApiError(response.status,result?.detail || 'Máy chủ AI đang bận, vui lòng thử lại.')
  return result
}