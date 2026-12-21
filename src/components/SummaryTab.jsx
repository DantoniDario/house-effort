import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase'

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
const shiftMonth = (key, delta) => {
  const [y, m] = key.split('-').map(Number)
  return monthKey(new Date(y, m - 1 + delta, 1))
}
const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })
}

export default function SummaryTab({ house, me, members }) {
  const [month, setMonth] = useState(monthKey(new Date()))
  const [logs, setLogs] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    setLogs(null)
    const [y, m] = month.split('-').map(Number)
    const from = new Date(y, m - 1, 1)
    const to = new Date(y, m, 1)
    supabase.from('task_logs').select('user_id, points, task_types(label)')
      .eq('house_id', house.id).gte('done_at', from.toISOString()).lt('done_at', to.toISOString())
      .limit(10000)
      .then(({ data, error }) => {
        if (error) setErr(error.message)
        setLogs(data || [])
      })
  }, [house.id, month])

  const rows = useMemo(() => {
    if (!logs) return []
    const by = new Map(members.map((m) => [m.user_id, { id: m.user_id, name: m.display_name, points: 0, count: 0, tasks: {} }]))
    for (const l of logs) {
      const r = by.get(l.user_id) ?? { id: l.user_id, name: 'Former member', points: 0, count: 0, tasks: {} }
      r.points += Number(l.points); r.count += 1
      const label = l.task_types?.label ?? 'Removed task'
      r.tasks[label] = (r.tasks[label] || 0) + 1
      by.set(l.user_id, r)
    }
    return [...by.values()].sort((a, b) => b.points - a.points)
  }, [logs, members])

  const total = rows.reduce((s, r) => s + r.points, 0)

  return (
    <>
      <div className="month-nav">
        <button className="arrow" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <h2 className="month-label" aria-live="polite">{monthLabel(month)}</h2>
        <button
          className="arrow" aria-label="Next month"
          disabled={month >= monthKey(new Date())}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >›</button>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      {!logs ? <p className="muted">Loading…</p> : total === 0 ? (
        <p className="empty">No tasks logged this month.</p>
      ) : (
        <ul className="sum">
          {rows.map((r) => {
            const share = total ? Math.round((r.points / total) * 100) : 0
            const top = Object.entries(r.tasks).sort((a, b) => b[1] - a[1]).slice(0, 4)
            return (
              <li key={r.id}>
                <div className="sum-head">
                  <strong>{r.name}{r.id === me.id ? ' (you)' : ''}</strong>
                  <span>{r.points} pts · {share}%</span>
                </div>
                <div className="bar" role="img" aria-label={`${share}% of total effort`}>
                  <span style={{ width: `${share}%` }} />
                </div>
                <p className="muted small">
                  {r.count} tasks{top.length ? ': ' + top.map(([k, v]) => `${k} ×${v}`).join(', ') : ''}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
