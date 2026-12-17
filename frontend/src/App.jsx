import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import api, { message } from './api'
import { Dashboard, Movements, Products, Reports, Users, Warehouses } from './pages'

function Auth() {
  const token = new URLSearchParams(window.location.search).get('token')
  const [signup, setSignup] = useState(false)
  const [v, set] = useState({})
  const [note, setNote] = useState('')
  const fields = token ? ['password'] : signup ? ['company_name', 'email', 'password'] : ['email', 'password']
  const submit = async (e) => {
    e.preventDefault()
    try {
      if (token) {
        await api.post('auth/accept/', { token, password: v.password })
        window.location.href = '/'
        return
      }
      if (signup) await api.post('auth/signup/', v)
      const { data } = await api.post('auth/login/', v)
      localStorage.setItem('access', data.access)
      localStorage.setItem('refresh', data.refresh)
      window.location.href = '/'
    } catch (err) { setNote(message(err)) }
  }
  return (
    <form className="box" onSubmit={submit}>
      <h2>{token ? 'Accept invite' : signup ? 'Create company' : 'Log in'}</h2>
      {fields.map((f) => <input key={f} required type={f === 'password' ? 'password' : 'text'}
        placeholder={f.replace('_', ' ')} onChange={(e) => set({ ...v, [f]: e.target.value })} />)}
      <button>Continue</button>
      {!token && <button type="button" onClick={() => setSignup(!signup)}>{signup ? 'I have an account' : 'New company'}</button>}
      <p className="error">{note}</p>
    </form>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const signedIn = localStorage.getItem('access') && !window.location.search.includes('token=')
  useEffect(() => {
    if (signedIn) api.get('auth/me/').then((r) => setUser(r.data))
      .catch(() => { localStorage.clear(); window.location.href = '/' })
  }, [signedIn])
  if (!signedIn) return <Auth />
  if (!user) return <p>Loading…</p>
  const canWrite = user.role !== 'STAFF'
  const pages = [
    ['/', 'Dashboard', Dashboard], ['/products', 'Products', Products],
    ['/warehouses', 'Warehouses', Warehouses], ['/movements', 'Movements', Movements],
    ...(canWrite ? [['/reports', 'Reports', Reports]] : []),
    ...(user.role === 'ADMIN' ? [['/users', 'Users', Users]] : []),
  ]
  return (
    <>
      <nav>
        {pages.map(([to, name]) => <NavLink key={to} to={to} end>{name}</NavLink>)}
        <button onClick={() => { localStorage.clear(); window.location.href = '/' }}>Log out</button>
      </nav>
      <main><Routes>
        {pages.map(([to, , Page]) => <Route key={to} path={to} element={<Page canWrite={canWrite} />} />)}
      </Routes></main>
    </>
  )
}
