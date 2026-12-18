import { useState } from 'react'

export default function InputField({
  label,
  name,
  value,
  onChange,
  type = 'text',
  required = true,
  error,
  placeholder,
  autoComplete,
  min,
  maxLength,
  readOnly = false,
  disabled = false,
}) {
  const [visible, setVisible] = useState(false)
  const password = type === 'password'
  const inputType = password && visible ? 'text' : type
  return (
    <div className="mb-3">
      <label className="form-label fw-semibold" htmlFor={name}>{label}</label>
      <div className={password ? 'input-group' : undefined}>
        <input
          className={`form-control${error ? ' is-invalid' : ''}`}
          id={name}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          autoComplete={autoComplete}
          min={min}
          maxLength={maxLength}
          readOnly={readOnly}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-error` : undefined}
        />
        {password && (
          <button
            className="btn btn-outline-secondary"
            type="button"
            onClick={() => setVisible((current) => !current)}
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        )}
        {error && <div className="invalid-feedback" id={`${name}-error`}>{error}</div>}
      </div>
    </div>
  )
}
