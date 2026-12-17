import { useCallback, useEffect, useState } from 'react'
import api, { message } from './api'

function useLoad(url) {
  const [state, set] = useState({ data: null, error: '' })
  const load = useCallback(() => {
    api.get(url).then((r) => set({ data: r.data, error: '' }))
      .catch((e) => set({ data: null, error: message(e) }))
  }, [url])
  useEffect(load, [load])
  return { ...state, load }
}

function Table({ rows, cols, action }) {
  if (!rows) return <p>Loading…</p>
  if (!rows.length) return <p>Nothing here yet.</p>
  return (
    <div className="scroll"><table>
      <thead><tr>{cols.map((c) => <th key={c}>{c.replaceAll('_', ' ')}</th>)}{action && <th />}</tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={r.id ?? i}>{cols.map((c) => <td key={c}>{String(r[c] ?? '')}</td>)}{action && <td>{action(r)}</td>}</tr>
      ))}</tbody>
    </table></div>
  )
}

function Form({ fields, initial = {}, button, onSave }) {
  const [values, set] = useState(initial)
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    try { await onSave(values); setError(''); set({}) } catch (err) { setError(message(err)) }
  }
  return (
    <form onSubmit={submit}>
      {fields.map((f) => (
        <input key={f} placeholder={f.replaceAll('_', ' ')} value={values[f] ?? ''}
          onChange={(e) => set({ ...values, [f]: e.target.value })} />
      ))}
      <button>{button}</button>
      <p className="error">{error}</p>
    </form>
  )
}

function Resource({ path, cols, fields, canWrite, filters = [] }) {
  const [query, setQuery] = useState({ page: 1 })
  const [editing, setEditing] = useState(null)
  const { data, error, load } = useLoad(`${path}/?${new URLSearchParams(query)}`)
  const save = async (v) => {
    if (editing) await api.patch(`${path}/${editing.id}/`, v)
    else await api.post(`${path}/`, v)
    setEditing(null); load()
  }
  return (
    <>
      <h2>{path}</h2>
      {['search', ...filters].map((f) => (
        <input key={f} placeholder={f} onChange={(e) => {
          const next = { ...query, page: 1, [f]: e.target.value }
          if (!e.target.value) delete next[f]
          setQuery(next)
        }} />
      ))}
      {canWrite && <Form key={editing?.id ?? 'new'} fields={fields} initial={editing ?? {}}
        button={editing ? 'Save changes' : 'Add'} onSave={save} />}
      <p className="error">{error}</p>
      {!error && <Table rows={data?.results} cols={cols}
        action={canWrite && ((r) => <button onClick={() => setEditing(r)}>Edit</button>)} />}
      <button disabled={!data?.previous} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button>
      <button disabled={!data?.next} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button>
    </>
  )
}

export const Products = ({ canWrite }) => <Resource path="products" canWrite={canWrite}
  filters={['category']} cols={['sku', 'name', 'category', 'selling_price', 'reorder_level']}
  fields={['sku', 'name', 'category', 'unit', 'cost_price', 'selling_price', 'reorder_level', 'barcode']} />

export function Warehouses({ canWrite }) {
  const stock = useLoad('reports/stock/')
  return (
    <>
      <Resource path="warehouses" canWrite={canWrite} cols={['id', 'name', 'location']} fields={['name', 'location']} />
      {canWrite && <><h3>Stock by warehouse</h3><Table rows={stock.data} cols={['warehouse__name', 'product__sku', 'quantity']} /></>}
    </>
  )
}

export function Movements({ canWrite }) {
  const history = useLoad('movements/')
  const products = useLoad('products/')
  const houses = useLoad('warehouses/')
  const [v, set] = useState({ type: 'PURCHASE_IN' })
  const [error, setError] = useState('')
  const types = canWrite ? ['PURCHASE_IN', 'SALE_OUT', 'TRANSFER', 'ADJUSTMENT', 'RETURN'] : ['PURCHASE_IN', 'SALE_OUT']
  const select = (key, list, label) => (
    <select value={v[key] ?? ''} onChange={(e) => set({ ...v, [key]: e.target.value })}>
      <option value="">{label}</option>
      {list?.results.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
    </select>
  )
  const input = (key) => <input placeholder={key.replace('_', ' ')} value={v[key] ?? ''}
    onChange={(e) => set({ ...v, [key]: e.target.value })} />
  const submit = async (e) => {
    e.preventDefault()
    const body = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ''))
    try { await api.post('movements/', body); set({ type: v.type }); setError(''); history.load() }
    catch (err) { setError(message(err)) }
  }
  return (
    <>
      <h2>Stock movements</h2>
      <form onSubmit={submit}>
        <select value={v.type} onChange={(e) => set({ type: e.target.value })}>
          {types.map((t) => <option key={t}>{t}</option>)}
        </select>
        {select('product', products.data, 'Product')}
        {['SALE_OUT', 'TRANSFER', 'ADJUSTMENT'].includes(v.type) && select('from_warehouse', houses.data, 'From')}
        {v.type !== 'SALE_OUT' && select('to_warehouse', houses.data, 'To')}
        {input('quantity')}
        {v.type === 'PURCHASE_IN' && input('unit_cost')}
        {input('reference')}
        <button>Record</button>
      </form>
      <p className="error">{error}</p>
      <Table rows={history.data?.results} cols={['type', 'product', 'quantity', 'reference', 'created_at']} />
    </>
  )
}

export function Dashboard({ canWrite }) {
  const products = useLoad('products/')
  const value = useLoad('reports/valuation/')
  const low = useLoad('reports/low-stock/')
  const recent = useLoad('movements/')
  return (
    <>
      <h2>Dashboard</h2>
      <p>Total SKUs: <b>{products.data?.count ?? '…'}</b></p>
      {canWrite && <p>Stock value: <b>{value.data?.total ?? '…'}</b>. Low-stock products: <b>{low.data?.length ?? '…'}</b></p>}
      <h3>Recent movements</h3>
      <Table rows={recent.data?.results.slice(0, 5)} cols={['type', 'product', 'quantity', 'created_at']} />
    </>
  )
}

export function Users() {
  const { data, error, load } = useLoad('users/')
  const [link, setLink] = useState('')
  const [failed, setFailed] = useState('')
  const change = (id, body) => api.patch(`users/${id}/`, body)
    .then(() => { setFailed(''); load() }).catch((e) => setFailed(message(e)))
  return (
    <>
      <h2>Users</h2>
      <Form fields={['email', 'role']} initial={{ role: 'STAFF' }} button="Invite"
        onSave={async (v) => setLink((await api.post('auth/invite/', { role: 'STAFF', ...v })).data.invite_link)} />
      <p>{link}</p>
      <p className="error">{error || failed}</p>
      <Table rows={data?.results} cols={['email', 'role', 'is_active']} action={(u) => (
        <>
          <select value={u.role} onChange={(e) => change(u.id, { role: e.target.value })}>
            <option>ADMIN</option><option>MANAGER</option><option>STAFF</option>
          </select>
          <button onClick={() => change(u.id, { is_active: !u.is_active })}>{u.is_active ? 'Deactivate' : 'Activate'}</button>
        </>
      )} />
    </>
  )
}

export function Reports() {
  const low = useLoad('reports/low-stock/')
  const value = useLoad('reports/valuation/')
  return (
    <>
      <h2>Low stock</h2>
      <p className="error">{low.error}</p>
      <Table rows={low.data} cols={['sku', 'name', 'total', 'reorder_level']} />
      <h2>Valuation: {value.data?.total}</h2>
      <Table rows={value.data?.items} cols={['sku', 'quantity', 'value']} />
    </>
  )
}
