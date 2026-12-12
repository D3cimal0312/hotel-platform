// A label, an input (or select) and its error message, wired together for screen readers.
export function Field({ label, name, error, as: Tag = 'input', children, ...props }) {
  const errorId = `${name}-error`;
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <Tag
        id={name}
        name={name}
        data-testid={`field-${name}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      >
        {children}
      </Tag>
      {error && <p id={errorId} className="field-error" role="alert" data-testid={`error-${name}`}>{error}</p>}
    </div>
  );
}