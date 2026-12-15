import { useState } from 'react'
import { Field, Icon, showErrors } from '../components/UI.jsx'
import { platforms, validateProject } from '../projects.js'

export default function NewProject({ start }) {
  const [values, setValues] = useState({
    name: '',
    requirements: '',
    platform: platforms[0],
  })
  const [errors, setErrors] = useState({})
  function change(key, value) {
    setValues((prev) => ({ ...prev, [key]: value }))
  }
  function submit(e) {
    e.preventDefault()
    if (!start) return
    if (showErrors(validateProject(values), setErrors)) return
    start({ ...values, name: values.name.trim(), requirements: values.requirements.trim() })
  }
  return (
    <div className="narrow">
      <h1 tabIndex={-1}>New project</h1>
      <form className="panel form" noValidate onSubmit={submit}>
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
        <button type="submit" className="btn dark" disabled={!start}>
          Create project <Icon name="arrow" size={18} />
        </button>
        {!start && (
          <p role="status">
            Project creation is currently unavailable. Changes here won’t be saved.
          </p>
        )}
      </form>
    </div>
  )
}
