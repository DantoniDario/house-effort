import { useEffect, useState, useCallback } from 'react'
import { supabase, configured } from './supabase'
import Auth from './components/Auth.jsx'
import HouseGate from './components/HouseGate.jsx'
import LogTab from './components/LogTab.jsx'
import ConfigTab from './components/ConfigTab.jsx'
import SummaryTab from './components/SummaryTab.jsx'

export default function App() {
  const [session, setSession] = useState(undefined) // undefined = loading
  const [membership, setMembership] = useState(undefined) // undefined = loading, null = none
  const [members, setMembers] = useState([])
  const [tab, setTab] = useState('log')

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadHouse = useCallback(async () => {
    if (!session) return
    const { data, error } = await supabase
      .from('house_members')
      .select('house_id, display_name, houses(id, name)')
      .eq('user_id', session.user.id)
      .order('joined_at')
      .limit(1)
    if (error || !data?.length) {
      setMembership(null)
      setMembers([])
      return
    }
    setMembership(data[0])
    const { data: all } = await supabase
      .from('house_members')
      .select('user_id, display_name')
      .eq('house_id', data[0].house_id)
    setMembers(all || [])
  }, [session])

  useEffect(() => {
    if (session) loadHouse()
    else setMembership(undefined)
  }, [session, loadHouse])

  if (!configured) {
    return (
      <main className="center">
        <div className="panel">
          <h1>Setup needed</h1>
          <p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your environment variables, then rebuild.</p>
        </div>
      </main>
    )
  }

  if (session === undefined || (session && membership === undefined)) {
    return <main className="center"><p className="muted">Loading…</p></main>
  }

  if (!session) return <Auth />

  if (!membership) {
    return <HouseGate onEntered={loadHouse} onSignOut={() => supabase.auth.signOut()} />
  }

  const house = membership.houses
  const me = { id: session.user.id, name: membership.display_name }

  async function leaveHouse() {
    if (!confirm(`Leave "${house.name}"? You can rejoin with the house code.`)) return
    await supabase.from('house_members').delete().eq('house_id', house.id).eq('user_id', me.id)
    setMembership(null)
  }

  return (
    <div className="shell">
      <header className="top">
        <div>
          <h1 className="house">{house.name}</h1>
          <p className="muted small">Signed in as {me.name}</p>
        </div>
        <div className="top-actions">
          <button className="ghost" onClick={leaveHouse}>Leave house</button>
          <button className="ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        {[['log', 'Log a task'], ['config', 'Configure tasks'], ['summary', 'Monthly summary']].map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'tab on' : 'tab'}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="content">
        {tab === 'log' && <LogTab house={house} me={me} members={members} />}
        {tab === 'config' && <ConfigTab house={house} />}
        {tab === 'summary' && <SummaryTab house={house} me={me} members={members} />}
      </main>
    </div>
  )
}
