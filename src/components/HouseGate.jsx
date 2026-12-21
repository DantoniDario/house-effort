import { useState } from 'react'
import { supabase } from '../supabase'

export default function HouseGate({ onEntered, onSignOut }) {
  const [mode, setMode] = useState('join')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [display, setDisplay] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    const fn = mode === 'join' ? 'join_house' : 'create_house'
    const { error } = await supabase.rpc(fn, { p_name: name, p_code: code, p_display: display })
    setBusy(false)
    if (error) setErr(error.message)
    else onEntered()
  }

  return (
    <main className="center">
      <form className="panel" onSubmit={submit}>
        <h1>{mode === 'join' ? 'Join your house' : 'Create a house'}</h1>
        <p className="muted">
          {mode === 'join'
            ? 'Enter the house name and the code shared by whoever created it.'
            : 'Choose a name and a code. Share both with the people you live with.'}
        </p>

        <label>House name
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>House code
          <input
            type="password" required minLength={mode === 'create' ? 6 : 1}
            autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)}
          />
          {mode === 'create' && <span className="hint">At least 6 characters.</span>}
        </label>
        <label>Your name in this house
          <input required value={display} onChange={(e) => setDisplay(e.target.value)} />
        </label>

        {err && <p className="error" role="alert">{err}</p>}

        <button className="primary" disabled={busy}>{mode === 'join' ? 'Join house' : 'Create house'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'join' ? 'create' : 'join'); setErr('') }}>
          {mode === 'join' ? 'Create a new house instead' : 'Join an existing house instead'}
        </button>
        <button type="button" className="link" onClick={onSignOut}>Sign out</button>
      </form>
    </main>
  )
}
