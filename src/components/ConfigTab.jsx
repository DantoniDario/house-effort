import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function ConfigTab({ house }) {
  const [tasks, setTasks] = useState(null)
  const [label, setLabel] = useState('')
  const [points, setPoints] = useState('1')
  const [showArchived, setShowArchived] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('task_types').select('*')
      .eq('house_id', house.id).order('sort_order').order('label')
    if (error) setErr(error.message)
    setTasks(data || [])
  }, [house.id])

  useEffect(() => { load() }, [load])

  async function run(promise) {
    setErr('')
    const { error } = await promise
    if (error) setErr(error.message)
    else load()
  }

  function add(e) {
    e.preventDefault()
    const next = (tasks?.reduce((m, t) => Math.max(m, t.sort_order), 0) ?? 0) + 1
    run(supabase.from('task_types').insert({
      house_id: house.id, label: label.trim(), effort_points: Number(points), sort_order: next,
    })).then(() => { setLabel(''); setPoints('1') })
  }

  const update = (id, patch) => run(supabase.from('task_types').update(patch).eq('id', id))

  async function move(index, dir) {
    const list = tasks.filter((t) => showArchived || t.active)
    const a = list[index], b = list[index + dir]
    if (!a || !b) return
    // swap sort_order; if equal, nudge
    const [sa, sb] = a.sort_order === b.sort_order ? [b.sort_order + dir, a.sort_order] : [b.sort_order, a.sort_order]
    await run(Promise.all([
      supabase.from('task_types').update({ sort_order: sa }).eq('id', a.id),
      supabase.from('task_types').update({ sort_order: sb }).eq('id', b.id),
    ]).then((rs) => rs.find((r) => r.error) || { error: null }))
  }

  if (!tasks) return <p className="muted">Loading…</p>
  const visible = tasks.filter((t) => showArchived || t.active)

  return (
    <>
      <p className="muted">These are the buttons shown in Log a task. Points measure effort: a bigger job gets more points.</p>
      {err && <p className="error" role="alert">{err}</p>}

      <form className="add" onSubmit={add}>
        <label>New task
          <input required maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Vacuuming" />
        </label>
        <label>Points
          <input required type="number" min="0" step="0.5" value={points} onChange={(e) => setPoints(e.target.value)} />
        </label>
        <button className="primary">Add task</button>
      </form>

      <label className="check">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
        Show archived tasks
      </label>

      {visible.length === 0 ? (
        <p className="empty">No tasks to show. Add your first task above.</p>
      ) : (
        <ul className="cfg">
          {visible.map((t, i) => (
            <li key={t.id} className={t.active ? '' : 'archived'}>
              <div className="order">
                <button className="ghost small" aria-label={`Move ${t.label} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button className="ghost small" aria-label={`Move ${t.label} down`} disabled={i === visible.length - 1} onClick={() => move(i, 1)}>↓</button>
              </div>
              <input
                aria-label="Task name" defaultValue={t.label} maxLength={40}
                onBlur={(e) => e.target.value.trim() && e.target.value !== t.label && update(t.id, { label: e.target.value.trim() })}
              />
              <input
                aria-label="Points" className="pts" type="number" min="0" step="0.5" defaultValue={Number(t.effort_points)}
                onBlur={(e) => Number(e.target.value) !== Number(t.effort_points) && update(t.id, { effort_points: Number(e.target.value) })}
              />
              <button className="ghost" onClick={() => update(t.id, { active: !t.active })}>
                {t.active ? 'Archive' : 'Restore'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">Changing points affects future logs only. Past entries keep the points they were logged with.</p>
    </>
  )
}
