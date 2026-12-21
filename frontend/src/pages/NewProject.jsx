import { useEffect, useRef, useState } from 'react'
import { Field, Icon, showErrors } from '../components/UI.jsx'
import { platforms, validateProject } from '../projects.js'

export default function NewProject({ onSave, onSaved }) {
  return (
    <div className="narrow">
      <h1 tabIndex={-1}>New project</h1>
      <ProjectForm onSave={onSave} onSaved={onSaved} />
    </div>
  )
}

export function ProjectForm({ project, onSave, onSaved, onCancel, onReload }) {
  const [values, setValues] = useState({
    name: project?.name ?? '',
    requirements: project?.requirements ?? '',
    platform: project?.platform ?? platforms[0],
  })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')
  const request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  const busy = status === 'pending'
  const blocked = status === 'conflict' || status === 'missing'
  const messages = {
    invalid: 'Check the project name, description and platform.',
    missing: 'This project is no longer available.',
    conflict: 'The project changed elsewhere. Copy your edits before loading the latest version.',
    unavailable: project
      ? 'We couldn’t confirm your changes. Check the saved project before trying again.'
      : 'We couldn’t confirm creation. Check My projects before trying again to avoid a duplicate.',
  }
  function change(key, value) {
    setValues((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }
  async function submit(e) {
    e.preventDefault()
    if (!onSave || request.current || blocked) return
    if (showErrors(validateProject(values), setErrors)) return
    const controller = new window.AbortController()
    request.current = controller
    setStatus('pending')
    const result = await onSave(
      {
        ...values,
        name: values.name.trim(),
        requirements: values.requirements.trim(),
      },
      controller.signal,
    )
    if (controller.signal.aborted) return
    request.current = null
    setStatus(result.error ?? '')
    if (result.project) onSaved(result.project)
  }
  return (
    <form className="panel form" noValidate onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy}>
        <Field
          id="name"
          label="Project name"
          placeholder="Enter a project name"
          required
          maxLength={80}
          value={values.name}
          onChange={(e) => change('name', e.target.value)}
          error={errors.name}
        />
        <fieldset>
          <legend>Target platform</legend>
          <div className="choices">
            {platforms.map((name, i) => (
              <label key={name}>
                <input
                  type="radio"
                  name="platform"
                  checked={name === values.platform}
                  onChange={() => change('platform', name)}
                />
                <Icon name={i ? 'mobile' : 'web'} />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          area
          id="requirements"
          label="Project description"
          placeholder="What should your app do, and who will use it?"
          rows={5}
          required
          maxLength={4000}
          value={values.requirements}
          onChange={(e) => change('requirements', e.target.value)}
          error={errors.requirements}
        />
      </fieldset>
      {messages[status] && (
        <p className="error" role="alert">
          {messages[status]}
        </p>
      )}
      {status === 'conflict' && (
        <button type="button" className="btn light" onClick={onReload}>
          Load latest version
        </button>
      )}
      <div className="actions project-actions">
        {onCancel && (
          <button type="button" className="btn light" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn dark" disabled={!onSave || busy || blocked}>
          {busy ? 'Saving…' : project ? 'Save changes' : 'Create project'}{' '}
          <Icon name="arrow" size={18} />
        </button>
      </div>
      {!onSave && (
        <p role="status">Project creation is currently unavailable. Changes here won’t be saved.</p>
      )}
    </form>
  )
}
