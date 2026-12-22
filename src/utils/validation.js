// Boundary values: full_name 2-60 chars (trimmed), postal_code exactly 5 digits, quantity 1-99.
export const COUNTRIES = [
  { value: 'US', label: 'United States' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'DE', label: 'Germany' },
  { value: 'IN', label: 'India' },
  { value: 'XX', label: 'Atlantis (XX – triggers server error)' },
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateShipping(v) {
  const e = {}
  const name = v.full_name.trim()
  if (!name) e.full_name = 'Full name is required'
  else if (name.length < 2) e.full_name = 'Full name must be at least 2 characters'
  else if (name.length > 60) e.full_name = 'Full name must be at most 60 characters'
  if (!v.email.trim()) e.email = 'Email is required'
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Enter a valid email address'
  if (!v.address.trim()) e.address = 'Address is required'
  if (!v.city.trim()) e.city = 'City is required'
  if (!v.postal_code) e.postal_code = 'Postal code is required'
  else if (!/^\d{5}$/.test(v.postal_code)) e.postal_code = 'Postal code must be exactly 5 digits'
  if (!v.country) e.country = 'Country is required'
  return e
}

export function validateQuantity(value) {
  if (value === '' || value === null || value === undefined) return 'Quantity is required'
  if (!/^\d+$/.test(String(value))) return 'Quantity must be a whole number'
  const n = Number(value)
  if (n < 1) return 'Quantity must be at least 1'
  if (n > 99) return 'Quantity must be at most 99'
  return ''
}

export const money = (n) => `$${Number(n ?? 0).toFixed(2)}`
