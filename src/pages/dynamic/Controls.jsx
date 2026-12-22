import { useId, useState } from 'react'

const FRUITS = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry', 'Grape', 'Mango', 'Orange']

function Autocomplete() {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(-1)
  const listId = useId()
  const matches = text ? FRUITS.filter((f) => f.toLowerCase().startsWith(text.toLowerCase())) : []
  const show = open && matches.length > 0
  const choose = (v) => {
    setText(v)
    setOpen(false)
    setIndex(-1)
  }
  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setIndex((i) => Math.min(i + 1, matches.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && show && index >= 0) {
      e.preventDefault()
      choose(matches[index])
    } else if (e.key === 'Escape') setOpen(false)
  }
  return (
    <div className="autocomplete">
      <label htmlFor={`${listId}-in`}>Fruit (autocomplete)</label>
      <input
        id={`${listId}-in`}
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && index >= 0 ? `${listId}-${index}` : undefined}
        data-testid="autocomplete-input"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
          setIndex(-1)
        }}
        onKeyDown={onKey}
      />
      {show && (
        <ul role="listbox" id={listId} className="suggestions" data-testid="autocomplete-list">
          {matches.map((m, i) => (
            <li
              key={m}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === index}
              data-testid={`autocomplete-option-${m.toLowerCase()}`}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(m)
              }}
            >
              {m}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function ControlsDemo() {
  const [select, setSelect] = useState('')
  const [checks, setChecks] = useState({ red: false, green: false, blue: false })
  const [size, setSize] = useState('m')
  const [on, setOn] = useState(false)
  const [visible, setVisible] = useState(true)
  const [dynId, setDynId] = useState(() => Math.random().toString(36).slice(2, 8))
  const [dbl, setDbl] = useState('Not double-clicked')
  const [ctx, setCtx] = useState('Not right-clicked')
  const [hoverMenu, setHoverMenu] = useState(false)
  const [tip, setTip] = useState(false)

  return (
    <section aria-labelledby="controls-h">
      <h2 id="controls-h">Form controls</h2>
      <label>
        Dropdown
        <select data-testid="dropdown" value={select} onChange={(e) => setSelect(e.target.value)}>
          <option value="">Choose…</option>
          <option value="one">One</option>
          <option value="two">Two</option>
          <option value="three">Three</option>
        </select>
      </label>
      <p data-testid="dropdown-value">Selected: {select || 'none'}</p>

      <fieldset>
        <legend>Colors (checkbox group)</legend>
        {Object.keys(checks).map((c) => (
          <label key={c} className="inline">
            <input type="checkbox" data-testid={`check-${c}`} checked={checks[c]} onChange={(e) => setChecks({ ...checks, [c]: e.target.checked })} />
            {c}
          </label>
        ))}
      </fieldset>
      <p data-testid="checks-value">Checked: {Object.keys(checks).filter((k) => checks[k]).join(', ') || 'none'}</p>

      <fieldset>
        <legend>Size (radio group)</legend>
        {['s', 'm', 'l'].map((s) => (
          <label key={s} className="inline">
            <input type="radio" name="size" value={s} data-testid={`radio-${s}`} checked={size === s} onChange={() => setSize(s)} />
            {s.toUpperCase()}
          </label>
        ))}
      </fieldset>

      <button type="button" role="switch" aria-checked={on} data-testid="toggle-switch" className="switch" onClick={() => setOn(!on)}>
        Notifications: {on ? 'On' : 'Off'}
      </button>

      <Autocomplete />

      <div className="row">
        <button type="button" data-testid="toggle-visibility" aria-expanded={visible} onClick={() => setVisible(!visible)}>
          {visible ? 'Hide' : 'Show'} element
        </button>
        <span data-testid="visibility-target" hidden={!visible}>
          I am sometimes hidden
        </span>
      </div>

      <div className="row">
        <button type="button" data-testid="regenerate-id" onClick={() => setDynId(Math.random().toString(36).slice(2, 8))}>
          Regenerate id
        </button>
        <span id={`dyn-${dynId}`} data-testid="dynamic-id-element">
          Element with dynamic id: dyn-{dynId}
        </span>
      </div>

      <div className="row">
        <button type="button" data-testid="dblclick-target" onDoubleClick={() => setDbl('Double-clicked!')}>
          Double-click me
        </button>
        <span data-testid="dblclick-result">{dbl}</span>
        <div
          className="target-box"
          tabIndex={0}
          data-testid="rightclick-target"
          onContextMenu={(e) => {
            e.preventDefault()
            setCtx('Right-clicked!')
          }}
        >
          Right-click me
        </div>
        <span data-testid="rightclick-result">{ctx}</span>
      </div>

      <div className="row">
        <div className="hover-menu" onMouseEnter={() => setHoverMenu(true)} onMouseLeave={() => setHoverMenu(false)} onFocus={() => setHoverMenu(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHoverMenu(false)}>
          <button type="button" data-testid="hover-menu-trigger" aria-haspopup="true" aria-expanded={hoverMenu}>
            Hover menu
          </button>
          {hoverMenu && (
            <ul role="menu" data-testid="hover-menu">
              <li role="none"><button role="menuitem" type="button" data-testid="hover-menu-item-1">Menu item 1</button></li>
              <li role="none"><button role="menuitem" type="button" data-testid="hover-menu-item-2">Menu item 2</button></li>
            </ul>
          )}
        </div>
        <span className="tooltip-wrap">
          <button type="button" data-testid="tooltip-trigger" aria-describedby="tip" onMouseEnter={() => setTip(true)} onMouseLeave={() => setTip(false)} onFocus={() => setTip(true)} onBlur={() => setTip(false)}>
            Hover for tooltip
          </button>
          {tip && (
            <span role="tooltip" id="tip" data-testid="tooltip">
              Helpful tooltip text
            </span>
          )}
        </span>
      </div>
    </section>
  )
}
