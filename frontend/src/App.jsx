import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import api, { message } from './api'
import Icon from './icons'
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
    <div className="auth">
      <section className="hero">
        <div className="brand"><span className="logo"><Icon name="box" /></span>StockFlow</div>
        <div>
          <h1>Inventory control your whole team can trust.</h1>
          <p>Track every unit across warehouses with an immutable ledger, live valuation and role-based access.</p>
          <ul>
            {['Isolated data for every company', 'Atomic transfers and low-stock alerts', 'Admin, Manager and Staff roles'].map((t) => (
              <li key={t}><span><Icon name="check" size={13} /></span>{t}</li>
            ))}
          </ul>
        </div>
        <small style={{ color: '#8794b8' }}>Multi-tenant stock management</small>
      </section>
      <section className="pane">
        <form className="box" onSubmit={submit}>
          <h2>{token ? 'Accept your invite' : signup ? 'Create your company' : 'Welcome back'}</h2>
          <p className="tag">{token ? 'Set a password to join your team.' : signup ? 'Start managing stock in minutes.' : 'Log in to your workspace.'}</p>
          {fields.map((f) => (
            <label key={f}>{f.replace('_', ' ')}
              <input required type={f === 'password' ? 'password' : f === 'email' ? 'email' : 'text'}
                placeholder={f === 'email' ? 'you@company.com' : f.replace('_', ' ')}
                onChange={(e) => set({ ...v, [f]: e.target.value })} />
            </label>
          ))}
          <button>{token ? 'Join workspace' : signup ? 'Create company' : 'Log in'}</button>
          {!token && <button type="button" className="ghost" onClick={() => setSignup(!signup)}>
            {signup ? 'I already have an account' : 'Register a new company'}</button>}
          <p className="error">{note}</p>
        </form>
      </section>
    </div>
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
  if (!user) return <p style={{ padding: 24 }}>Loading…</p>
  const canWrite = user.role !== 'STAFF'
  const pages = [
    ['/', 'Dashboard', 'dashboard', Dashboard], ['/products', 'Products', 'products', Products],
    ['/warehouses', 'Warehouses', 'warehouses', Warehouses], ['/movements', 'Movements', 'movements', Movements],
    ...(canWrite ? [['/reports', 'Reports', 'reports', Reports]] : []),
    ...(user.role === 'ADMIN' ? [['/users', 'Users', 'users', Users]] : []),
  ]
  return (
    <div className="shell">
      <aside>
        <div className="brand"><span className="logo"><Icon name="box" /></span><span className="t">StockFlow</span></div>
        <div className="navlabel">Workspace</div>
        {pages.map(([to, name, icon]) => <NavLink key={to} to={to} end><Icon name={icon} />{name}</NavLink>)}
        <div className="me">
          <span className="avatar">{(user.email ?? user.role ?? 'U')[0].toUpperCase()}</span>
          <div><b>{user.email ?? 'Signed in'}</b><small>{user.role}</small></div>
          <button title="Log out" onClick={() => { localStorage.clear(); window.location.href = '/' }}><Icon name="logout" /></button>
        </div>
      </aside>
      <main><Routes>
        {pages.map(([to, , , Page]) => <Route key={to} path={to} element={<Page canWrite={canWrite} />} />)}
      </Routes></main>
    </div>
  )
}