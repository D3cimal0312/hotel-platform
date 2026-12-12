export function Banner({ kind = 'error', children }) {
  return (
    <div className={`banner banner-${kind}`} role={kind === 'error' ? 'alert' : 'status'} data-testid={`banner-${kind}`}>
      {children}
    </div>
  );
}