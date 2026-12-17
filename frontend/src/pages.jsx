import { useCallback, useEffect, useState } from 'react'
import api, { message } from './api'
import Icon from './icons'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const MONEY = ['selling_price', 'cost_price', 'value']
const NUM = ['quantity', 'reorder_level', 'total']

function useLoad(url) {
  const [state, set] = useState({ data: null, error: '' })
  const load = useCallback(() => {
    api.get(url).then((r) => set({ data: r.data, error: '' }))
      .catch((e) => set({ data: null, error: message(e) }))
  }, [url])
  useEffect(load, [load])
  return { ...state, load }
}

const nameOf = (list, id) => list?.results.find((x) => x.id === id)?.name ?? id ?? ''

function Head({ title, sub }) {
  return <div className="head"><div><h2>{title}</h2><p>{sub}</p></div></div>
}

function Cell({ col, row }) {
  const x = row[col]
  if (col === 'type') return <span className={`badge ${x}`}><i />{String(x).replace('_', ' ')}</span>
  if (col === 'is_active') return <span className={`badge ${x ? 'ON' : 'OFF'}`}><i />{x ? 'Active' : 'Inactive'}</span>
  if (col === 'role') return <span className="badge role">{x}</span>
  if (col === 'created_at') return new Date(x).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  if (MONEY.includes(col)) return money.format(Number(x))
  if (NUM.includes(col)) return num.format(Number(x))
  return String(x ?? '')
}

function Table({ rows, cols, action }) {
  if (!rows) return <div className="panel">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" />)}</div>
  if (!rows.length) {
    return (
      <div className="panel empty"><Icon name="inbox" size={30} /><b>Nothing here yet</b>
        <span>Records you add will appear here.</span></div>
    )
  }
  const isNum = (c) => MONEY.includes(c) || NUM.includes(c)
  return (
    <div className="scroll"><table>
      <thead><tr>
        {cols.map((c) => <th key={c} className={isNum(c) ? 'num' : ''}>{c.replaceAll('_', ' ')}</th>)}
        {action && <th />}
      </tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={r.id ?? i}>
          {cols.map((c) => <td key={c} className={isNum(c) ? 'num' : ''}><Cell col={c} row={r} /></td>)}
          {action && <td>{action(r)}</td>}
        </tr>
      ))}</tbody>
    </table></div>
  )
}

function Form({ title, fields, initial = {}, button, onSave, onCancel }) {
  const [values, set] = useState(initial)
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    try { await onSave(values); setError(''); set({}) } catch (err) { setError(message(err)) }
  }
  return (
    <form className="panel" onSubmit={submit}>
      {title && <p className="formtitle">{title}</p>}
      <div className="grid">
        {fields.map((f) => (
          <label key={f}>{f.replaceAll('_', ' ')}
            <input placeholder={f.replaceAll('_', ' ')} value={values[f] ?? ''}
              onChange={(e) => set({ ...values, [f]: e.target.value })} />
          </label>
        ))}
      </div>
      <div className="actions">
        <button>{button}</button>
        {onCancel && <button type="button" className="secondary" onClick={onCancel}>Cancel</button>}
      </div>
      <p className="error">{error}</p>
    </form>
  )
}

function Resource({ path, title, sub, cols, fields, canWrite, filters = [] }) {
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
      <Head title={title} sub={sub} />
      {canWrite && <Form key={editing?.id ?? 'new'} title={editing ? `Edit ${editing.name}` : `Add to ${title.toLowerCase()}`}
        fields={fields} initial={editing ?? {}} button={editing ? 'Save changes' : 'Add'}
        onSave={save} onCancel={editing ? () => setEditing(null) : null} />}
      <div className="toolbar">
        {['search', ...filters].map((f) => (
          <input key={f} placeholder={f === 'search' ? 'Search…' : `Filter by ${f}`} onChange={(e) => {
            const next = { ...query, page: 1, [f]: e.target.value }
            if (!e.target.value) delete next[f]
            setQuery(next)
          }} />
        ))}
      </div>
      <p className="error">{error}</p>
      {!error && <Table rows={data?.results} cols={cols}
        action={canWrite && ((r) => <button onClick={() => setEditing(r)}>Edit</button>)} />}
      <div className="pager">
        <button className="secondary" disabled={!data?.previous} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button>
        <button className="secondary" disabled={!data?.next} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button>
      </div>
    </>
  )
}

export const Products = ({ canWrite }) => <Resource path="products" title="Products"
  sub="Your catalogue, pricing and reorder levels." canWrite={canWrite} filters={['category']}
  cols={['sku', 'name', 'category', 'selling_price', 'reorder_level']}
  fields={['sku', 'name', 'category', 'unit', 'cost_price', 'selling_price', 'reorder_level', 'barcode']} />

export function Warehouses({ canWrite }) {
  const stock = useLoad('reports/stock/')
  return (
    <>
      <Resource path="warehouses" title="Warehouses" sub="Locations where your stock is held."
        canWrite={canWrite} cols={['id', 'name', 'location']} fields={['name', 'location']} />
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
    <label>{label}
      <select value={v[key] ?? ''} onChange={(e) => set({ ...v, [key]: e.target.value })}>
        <option value="">Choose…</option>
        {list?.results.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
    </label>
  )
  const input = (key) => (
    <label>{key.replace('_', ' ')}
      <input placeholder={key.replace('_', ' ')} value={v[key] ?? ''}
        onChange={(e) => set({ ...v, [key]: e.target.value })} />
    </label>
  )
  const submit = async (e) => {
    e.preventDefault()
    const body = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ''))
    try { await api.post('movements/', body); set({ type: v.type }); setError(''); history.load() }
    catch (err) { setError(message(err)) }
  }
  const rows = history.data?.results.map((m) => ({
    ...m,
    product: nameOf(products.data, m.product),
    from_warehouse: nameOf(houses.data, m.from_warehouse),
    to_warehouse: nameOf(houses.data, m.to_warehouse),
  }))
  return (
    <>
      <Head title="Stock movements" sub="Every change is written to an immutable ledger." />
      <form className="panel" onSubmit={submit}>
        <p className="formtitle">Record a movement</p>
        <div className="grid">
          <label>type
            <select value={v.type} onChange={(e) => set({ type: e.target.value })}>
              {types.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          {select('product', products.data, 'Product')}
          {['SALE_OUT', 'TRANSFER', 'ADJUSTMENT'].includes(v.type) && select('from_warehouse', houses.data, 'From')}
          {v.type !== 'SALE_OUT' && select('to_warehouse', houses.data, 'To')}
          {input('quantity')}
          {v.type === 'PURCHASE_IN' && input('unit_cost')}
          {input('reference')}
        </div>
        <div className="actions"><button>Record</button></div>
        <p className="error">{error}</p>
      </form>
      <Table rows={rows} cols={['type', 'product', 'from_warehouse', 'to_warehouse', 'quantity', 'reference', 'created_at']} />
    </>
  )
}

function Kpi({ icon, label, value, tone = '' }) {
  return (
    <div className={`kpi ${tone}`}>
      <span className="kpi-ico"><Icon name={icon} size={22} /></span>
      <div><small>{label}</small><b>{value}</b></div>
    </div>
  )
}

export function Dashboard({ canWrite }) {
  const products = useLoad('products/')
  const value = useLoad('reports/valuation/')
  const low = useLoad('reports/low-stock/')
  const stock = useLoad('reports/stock/')
  const recent = useLoad('movements/')
  const rows = recent.data?.results.slice(0, 6).map((m) => ({ ...m, product: nameOf(products.data, m.product) }))
  const byHouse = Object.entries((stock.data ?? []).reduce((a, r) => (
    { ...a, [r.warehouse__name]: (a[r.warehouse__name] ?? 0) + Number(r.quantity) }), {}))
  const max = Math.max(1, ...byHouse.map(([, q]) => q))
  const lowCount = low.data?.length
  return (
    <>
      <Head title="Dashboard" sub="A live overview of your stock." />
      <div className="kpis">
        <Kpi icon="products" label="Total SKUs" value={products.data?.count ?? '…'} />
        {canWrite && <Kpi icon="coins" tone="green" label="Stock value"
          value={value.data ? money.format(Number(value.data.total)) : '…'} />}
        {canWrite && <Kpi icon="alert" tone={lowCount ? 'red' : 'blue'} label="Low-stock products" value={lowCount ?? '…'} />}
        <Kpi icon="activity" tone="blue" label="Movements logged" value={recent.data?.count ?? '…'} />
      </div>
      {canWrite && (
        <div className="split">
          <div className="panel card">
            <h3>Stock by warehouse</h3>
            {byHouse.length === 0 && <span style={{ color: 'var(--muted)' }}>No stock recorded yet.</span>}
            {byHouse.map(([name, q]) => (
              <div className="bar" key={name}>
                <div><span style={{ background: 'none', height: 'auto' }}>{name}</span><b>{num.format(q)} units</b></div>
                <span><i style={{ width: `${(q / max) * 100}%` }} /></span>
              </div>
            ))}
          </div>
          <div className="panel card">
            <h3>Needs restocking</h3>
            {!lowCount && <div className="good"><Icon name="check" /> All products are above reorder level</div>}
            {low.data?.slice(0, 5).map((p) => (
              <div className="alertrow" key={p.sku}>
                <div><b>{p.name}</b><small>{p.sku} · reorder at {num.format(Number(p.reorder_level))}</small></div>
                <span className="badge">{num.format(Number(p.total))} left</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <h3>Recent activity</h3>
      <Table rows={rows} cols={['type', 'product', 'quantity', 'created_at']} />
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
      <Head title="Team" sub="Invite people and manage their roles." />
      <Form title="Invite a teammate" fields={['email', 'role']} initial={{ role: 'STAFF' }} button="Send invite"
        onSave={async (v) => setLink((await api.post('auth/invite/', { role: 'STAFF', ...v })).data.invite_link)} />
      {link && (
        <div className="callout"><span>{link}</span>
          <button onClick={() => navigator.clipboard?.writeText(link)}><Icon name="copy" size={15} />Copy</button></div>
      )}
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
      <Head title="Reports" sub="Low-stock products and weighted-average valuation." />
      <h3 style={{ marginTop: 0 }}>Low stock</h3>
      <p className="error">{low.error}</p>
      <Table rows={low.data} cols={['sku', 'name', 'total', 'reorder_level']} />
      <h3>Inventory valuation{value.data ? ` · ${money.format(Number(value.data.total))}` : ''}</h3>
      <Table rows={value.data?.items} cols={['sku', 'quantity', 'value']} />
    </>
  )
}