import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Banner } from '../components/Banner.jsx';
import { Field } from '../components/Field.jsx';
import { loginSchema, registerSchema, validate } from '../schemas.js';

export function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const location = useLocation();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  // Once login succeeds the user object appears and this redirect runs. Staff start in their own area.
  if (user) {
    const home = user.role === 'user' ? '/' : '/staff';
    return <Navigate to={location.state?.from ?? home} replace />;
  }

  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const { data, errors: fieldErrors } = validate(isLogin ? loginSchema : registerSchema, values);
    setErrors(fieldErrors);
    setFormError('');
    if (!data) return;

    setBusy(true);
    try {
      await (isLogin ? login(data.email, data.password) : register(data.email, data.password));
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="auth-card">
      <h1>{isLogin ? 'Log in' : 'Create your account'}</h1>
      {formError && <Banner>{formError}</Banner>}
      <form onSubmit={onSubmit} noValidate>
        <Field label="Email" name="email" type="email" autoComplete="email" value={values.email} onChange={change} error={errors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={isLogin ? 'current-password' : 'new-password'}
          value={values.password}
          onChange={change}
          error={errors.password}
        />
        {!isLogin && <p className="small muted">At least 8 characters.</p>}
       <button type="submit" className="btn btn-block" disabled={busy} data-testid="auth-submit">
          {busy ? 'Please wait...' : isLogin ? 'Log in' : 'Sign up'}
        </button>
      </form>
      <p className="small">
        {isLogin ? (
          <>New here? <Link to="/register" state={location.state}>Create an account</Link></>
        ) : (
          <>Already registered? <Link to="/login" state={location.state}>Log in</Link></>
        )}
      </p>
    </section>
  );
}