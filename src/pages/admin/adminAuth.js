import { useNavigate } from 'react-router-dom'

export function adminToken() {
  return localStorage.getItem('adminToken')
}

export function adminEmail() {
  try {
    return JSON.parse(localStorage.getItem('adminInfo') || 'null')?.email || ''
  } catch {
    return ''
  }
}

export function useAdminLogout() {
  const navigate = useNavigate()
  return () => {
    localStorage.removeItem('adminToken')
    localStorage.removeItem('adminInfo')
    navigate('/admin/login')
  }
}
