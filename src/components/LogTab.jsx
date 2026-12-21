import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'

const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function Tally({ n }) {
  // groups of five, like tally marks
  const groups = Math.floor(n / 5)
  const rest = n % 5
  return (
    <span className="tally" aria-label={`${n} today`}>
      {n === 0 ? <span className="tally-zero">0</span> : (
        <>
          {Array.from({ length: groups }).map((_, i) => <span key={i} className="five">||||</span>)}
          {rest > 0 && <span>{'|'.repeat(rest)}</span>}
        </>
      )}
    </span>
  )
}

export default function LogTab({ house, me, members }) {
  const [tasks, setTasks] = useState(null)
  const [logs, setLogs] = useState([])
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState('')
  const nameOf = (uid) => members.find((m) => m.user_id === uid)?.display_name ?? 'Someone'

  const load = useCallback(async () => {
    const since = new Date(); since.setHours(0, 0, 0, 0)
    const [t, l] = await Promise.all([
      supabase.from('task_types').select('*').eq('house_id', house.id).eq('active', true)
        .order('sort_order').order('label'),
      supabase.from('task_logs').select('id, task_type_id, user_id, points, done_at, task_types(label)')
        .eq('house_id', house.id).gte('done_at', since.toISOString()).order('done_at', { ascending: false }),
    ])
    if (t.error || l.error) setErr((t.error || l.error).message)
    setTasks(t.data || [])
    setLogs(l.data || [])
  }, [house.id])

  useEffect(() => { load() }, [load])

  async function logTask(task) {
    setErr(''); setBusy(task.id)
    const { error } = await supabase.from('task_logs').insert({
      house_id: house.id, task_type_id: task.id, points: task.effort_points,
    })
    setBusy(null)
    if (error) setErr(error.message)
    else load()
  }

  async function undo(id) {
    const { error } = await supabase.from('task_logs').delete().eq('id', id)
    if (error) setErr(error.message)
    else load()
  }

  if (!tasks) return <p className="muted">Loading…</p>

  const myCount = (taskId) => logs.filter((l) => l.task_type_id === taskId && l.user_id === me.id).length

  return (
    <>
      {err && <p className="error" role="alert">{err}</p>}

      {tasks.length === 0 ? (
        <p className="empty">No tasks yet. Add some in the Configure tasks tab.</p>
      ) : (
        <div className="grid">
          {tasks.map((t) => (
            <button key={t.id} className="task" disabled={busy === t.id} onClick={() => logTask(t)}>
              <span className="task-label">{t.label}</span>
              <span className="task-pts">{Number(t.effort_points)} pts</span>
              <Tally n={myCount(t.id)} />
            </button>
          ))}
        </div>
      )}

      <h2>Today in the house</h2>
      {logs.length === 0 ? (
        <p className="empty">Nothing logged yet today. Tap a task above when you finish it.</p>
      ) : (
        <ul className="feed">
          {logs.map((l) => (
            <li key={l.id}>
              <span className="time">{fmtTime(l.done_at)}</span>
              <span><strong>{nameOf(l.user_id)}</strong> did {l.task_types?.label ?? 'a removed task'}</span>
              <span className="muted">+{Number(l.points)}</span>
              {l.user_id === me.id
                ? <button className="ghost small" onClick={() => undo(l.id)}>Undo</button>
                : <span />}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
