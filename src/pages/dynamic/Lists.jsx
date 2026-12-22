import { useState } from 'react'

function DragList() {
  const [items, setItems] = useState(['Alpha', 'Beta', 'Gamma', 'Delta'])
  const [dragIndex, setDragIndex] = useState(null)
  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return
    const next = [...items]
    const [it] = next.splice(from, 1)
    next.splice(to, 0, it)
    setItems(next)
  }
  return (
    <section aria-labelledby="dnd-h">
      <h2 id="dnd-h">Drag and drop reorder</h2>
      <ul data-testid="dnd-list" className="dnd-list">
        {items.map((it, i) => (
          <li
            key={it}
            draggable
            data-testid={`dnd-item-${it.toLowerCase()}`}
            className={dragIndex === i ? 'dragging' : ''}
            onDragStart={(e) => {
              setDragIndex(i)
              e.dataTransfer?.setData('text/plain', String(i))
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              if (dragIndex !== null) move(dragIndex, i)
              setDragIndex(null)
            }}
            onDragEnd={() => setDragIndex(null)}
          >
            <span>{it}</span>
            <button type="button" aria-label={`Move ${it} up`} data-testid={`dnd-up-${it.toLowerCase()}`} disabled={i === 0} onClick={() => move(i, i - 1)}>
              ↑
            </button>
            <button type="button" aria-label={`Move ${it} down`} data-testid={`dnd-down-${it.toLowerCase()}`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
              ↓
            </button>
          </li>
        ))}
      </ul>
      <p data-testid="dnd-order">Order: {items.join(', ')}</p>
    </section>
  )
}

const ROWS = [
  { name: 'Carrot', qty: 12, price: 0.5 },
  { name: 'Apple', qty: 30, price: 1.2 },
  { name: 'Bread', qty: 5, price: 2.75 },
  { name: 'Donut', qty: 18, price: 1.0 },
]

function SortableTable() {
  const [sort, setSort] = useState({ key: null, dir: 'asc' })
  const rows = [...ROWS]
  if (sort.key) {
    rows.sort((a, b) => (a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0) * (sort.dir === 'asc' ? 1 : -1))
  }
  const click = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))
  return (
    <section aria-labelledby="sort-h">
      <h2 id="sort-h">Sortable table</h2>
      <div className="table-wrap">
      <table data-testid="sortable-table">
        <thead>
          <tr>
            {['name', 'qty', 'price'].map((k) => (
              <th key={k} scope="col" aria-sort={sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} data-testid={`sort-th-${k}`}>
                <button type="button" data-testid={`sort-${k}`} onClick={() => click(k)}>
                  {k}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.name}</td>
              <td>{r.qty}</td>
              <td>{r.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  )
}

function LoadMore() {
  const [count, setCount] = useState(5)
  return (
    <section aria-labelledby="more-h">
      <h2 id="more-h">Load more</h2>
      <ul data-testid="load-more-list">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} data-testid={`load-more-item-${i + 1}`}>
            Item {i + 1}
          </li>
        ))}
      </ul>
      <button type="button" data-testid="load-more" disabled={count >= 20} onClick={() => setCount((c) => Math.min(20, c + 5))}>
        {count >= 20 ? 'No more items' : 'Load more'}
      </button>
    </section>
  )
}

function Accordion() {
  const [open, setOpen] = useState(null)
  return (
    <section aria-labelledby="acc-h">
      <h2 id="acc-h">Accordion</h2>
      {['One', 'Two', 'Three'].map((n) => (
        <div key={n}>
          <h3>
            <button type="button" aria-expanded={open === n} aria-controls={`acc-${n}`} data-testid={`accordion-${n.toLowerCase()}`} onClick={() => setOpen(open === n ? null : n)}>
              Section {n}
            </button>
          </h3>
          <div id={`acc-${n}`} role="region" aria-label={`Section ${n}`} hidden={open !== n} data-testid={`accordion-panel-${n.toLowerCase()}`}>
            Panel content {n}
          </div>
        </div>
      ))}
    </section>
  )
}

export default function ListsDemo() {
  return (
    <>
      <DragList />
      <SortableTable />
      <LoadMore />
      <Accordion />
    </>
  )
}
