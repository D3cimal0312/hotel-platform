import { useState } from 'react';

// Dangerous actions need a second click. The first click turns the button into a question.
// onConfirm must handle its own errors (show a banner, for example).
export function ConfirmButton({ label, question = 'Are you sure?', confirmLabel = 'Yes', onConfirm, busy = false, className = 'btn btn-ghost' }) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return <button type="button" className={className} disabled={busy} onClick={() => setAsking(true)}>{label}</button>;
  }
  return (
    <span className="confirm">
      {question}{' '}
      <button
        type="button"
        className="btn btn-danger"
        disabled={busy}
        onClick={async () => {
          await Promise.resolve(onConfirm()).catch(() => {});
          setAsking(false);
        }}
      >
        {busy ? 'Working...' : confirmLabel}
      </button>{' '}
      <button type="button" className="btn btn-ghost" onClick={() => setAsking(false)}>No</button>
    </span>
  );
}