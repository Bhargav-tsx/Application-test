import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { products as api } from '../api'
import Field from '../components/Field'
import { ConfirmDialog } from '../components/Modal'
import { ErrorState, Loading } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import usePageTitle from '../hooks/usePageTitle'
import { money, validateQuantity } from '../utils/validation'

export default function ProductDetail() {
  const { id } = useParams()
  const { isAuthenticated, isAdmin } = useAuth()
  const cart = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [state, setState] = useState({ status: 'loading' })
  const [qty, setQty] = useState('1')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)
  const [edit, setEdit] = useState({ name: '', price: '', stock: '' })

  usePageTitle(state.product ? state.product.name : state.status === 'notfound' ? 'Product not found' : 'Product')

  const load = useCallback(() => {
    setState({ status: 'loading' })
    api
      .get(id)
      .then(({ data, headers }) => setState({ status: 'ok', product: data, etag: headers?.get?.('ETag') || null }))
      .catch((error) => setState({ status: error.status === 404 ? 'notfound' : 'error', error }))
  }, [id])

  useEffect(() => load(), [load])

  const qtyError = validateQuantity(qty)

  const add = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location.pathname } })
      return
    }
    try {
      await cart.add(state.product.id, Number(qty))
      toast('Added to cart', 'success')
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  const startEdit = () => {
    const p = state.product
    setEdit({ name: p.name, price: String(p.price), stock: String(p.stock) })
    setEditing(true)
  }

  const save = async (e) => {
    e.preventDefault()
    try {
      await api.patch(id, { name: edit.name, price: Number(edit.price), stock: Number(edit.stock) }, state.etag)
      setEditing(false)
      toast('Product updated', 'success')
      load()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const remove = async () => {
    setConfirmDelete(false)
    try {
      await api.remove(id)
      toast('Product deleted', 'success')
      navigate('/products')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  if (state.status === 'loading') return <Loading testId="product-loading" />
  if (state.status === 'notfound')
    return (
      <section data-testid="product-not-found">
        <h1>Product not found</h1>
        <p>404 – We could not find a product with id {id}.</p>
        <Link to="/products">Back to products</Link>
      </section>
    )
  if (state.status === 'error') return <ErrorState error={state.error} onRetry={load} testId="product-error" />

  const p = state.product
  return (
    <article data-testid="product-detail">
      <p>
        <Link to="/products" data-testid="back-to-products">
          ← Back to products
        </Link>
      </p>
      <h1 data-testid="product-name">{p.name}</h1>
      <p className="muted">
        {p.category} · SKU <span data-testid="product-sku">{p.sku}</span>
      </p>
      <p>{p.description}</p>
      <p className="price" data-testid="product-price">
        {money(p.price)}
      </p>
      <p data-testid="product-stock">{p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</p>

      <div className="row">
        <Field label="Quantity (1–99)" error={qtyError} testId="product-qty">
          {(props) => <input {...props} type="number" min="1" max="99" value={qty} onChange={(e) => setQty(e.target.value)} />}
        </Field>
        <button type="button" data-testid="add-to-cart" disabled={Boolean(qtyError) || p.stock <= 0} onClick={add}>
          Add to cart
        </button>
      </div>

      {isAdmin && (
        <section aria-label="Admin controls" className="admin-controls">
          <h2>Admin controls</h2>
          {editing ? (
            <form onSubmit={save} aria-label="Edit product">
              <Field label="Name" testId="edit-name">
                {(props) => <input {...props} required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}
              </Field>
              <Field label="Price" testId="edit-price">
                {(props) => <input {...props} type="number" step="0.01" min="0" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} />}
              </Field>
              <Field label="Stock" testId="edit-stock">
                {(props) => <input {...props} type="number" min="0" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} />}
              </Field>
              <div className="row">
                <button type="submit" data-testid="edit-save">
                  Save
                </button>
                <button type="button" data-testid="edit-cancel" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="row">
              <button type="button" data-testid="edit-product" onClick={startEdit}>
                Edit
              </button>
              <button type="button" className="danger" data-testid="delete-product" onClick={() => setConfirmDelete(true)}>
                Delete
              </button>
            </div>
          )}
        </section>
      )}
      {confirmDelete && (
        <ConfirmDialog
          title="Delete product"
          message={`Delete "${p.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </article>
  )
}
