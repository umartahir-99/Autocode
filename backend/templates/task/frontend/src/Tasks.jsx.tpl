import React, { useEffect, useState } from 'react'
import contract from '../../shared/contract.json'

export default function Tasks({ call, run, busy }) {
  const [items, setItems] = useState(null)
  const [editing, setEditing] = useState(null)
  const [title, setTitle] = useState('')

  async function load() {
    setItems(await call('listTasks'))
  }
  useEffect(() => {
    run(load)
  }, [])

  function reset() {
    setEditing(null)
    setTitle('')
  }

  function save(event) {
    event.preventDefault()
    if (!title.trim()) return
    run(async () => {
      const input = { title: title.trim() }
      if (editing) {
        const task = await call('updateTask', input, editing)
        replace(task)
      } else {
        const task = await call('createTask', input)
        setItems([task, ...items])
      }
      reset()
    })
  }

  function replace(task) {
    setItems(items.map((item) => (item.id === task.id ? task : item)))
  }

  return (
    <section>
      <h1>My tasks</h1>
      {items === null ? (
        <button disabled={busy} onClick={() => run(load)}>
          {busy ? 'Loading…' : 'Load tasks'}
        </button>
      ) : (
        <fieldset disabled={busy}>
          <form onSubmit={save}>
            <label>
              {editing ? 'Edit title' : 'New task'}
              <input
                required
                value={title}
                maxLength={contract.titleLimit}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <button className="primary" disabled={!title.trim()}>
              {editing ? 'Save' : 'Add task'}
            </button>
            {editing && (
              <button type="button" onClick={reset}>
                Cancel
              </button>
            )}
          </form>
          {!items.length && <p>No tasks yet.</p>}
          <ul>
            {items.map(({ id, title, completed }) => (
              <li key={id}>
                <label>
                  <input
                    type="checkbox"
                    checked={completed}
                    onChange={() =>
                      run(async () => {
                        replace(await call('updateTask', { completed: !completed }, id))
                      })
                    }
                  />
                  {completed ? <s>{title}</s> : title}
                </label>
                <button
                  aria-label={'Edit ' + title}
                  disabled={!!editing}
                  onClick={() =>
                    run(async () => {
                      const task = await call('readTask', undefined, id)
                      setEditing(id)
                      setTitle(task.title)
                    })
                  }
                >
                  Edit
                </button>
                <button
                  aria-label={'Delete ' + title}
                  disabled={!!editing}
                  onClick={() => {
                    if (window.confirm('Delete this task?'))
                      run(async () => {
                        await call('deleteTask', undefined, id)
                        setItems(items.filter((item) => item.id !== id))
                      })
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </section>
  )
}
