import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/Logo';
import { ApiError } from '../lib/api';

type Mode = 'login' | 'register';
type Fields = { name: string; email: string; password: string };
type Errors = Partial<Record<keyof Fields | 'form', string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(mode: Mode, f: Fields): Errors {
  const errors: Errors = {};
  if (mode === 'register' && !f.name.trim()) errors.name = 'Name is required.';
  if (!f.email.trim()) errors.email = 'Email is required.';
  else if (!EMAIL_RE.test(f.email.trim())) errors.email = 'Please enter a valid email address.';
  if (!f.password) errors.password = 'Password is required.';
  else if (mode === 'register' && f.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  else if (mode === 'register' && f.password.length > 72) errors.password = 'Password must be at most 72 characters.';
  return errors;
}

export function AuthPage({ mode }: { mode: Mode }) {
  const { login, register } = useAuth();
  const [fields, setFields] = useState<Fields>({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof Fields, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';

  const update = (key: keyof Fields, value: string) => {
    const next = { ...fields, [key]: value };
    setFields(next);
    if (touched[key]) setErrors((e) => ({ ...e, [key]: validate(mode, next)[key], form: undefined }));
  };

  const blur = (key: keyof Fields) => {
    setTouched((t) => ({ ...t, [key]: true }));
    setErrors((e) => ({ ...e, [key]: validate(mode, fields)[key] }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validate(mode, fields);
    setTouched({ name: true, email: true, password: true });
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      if (isRegister) await register(fields.name.trim(), fields.email.trim(), fields.password);
      else await login(fields.email.trim(), fields.password);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : null;
      setErrors({ ...(apiErr?.fields ?? {}), form: apiErr?.message ?? 'Something went wrong. Please try again.' });
      setSubmitting(false);
    }
  };

  const fieldProps = (key: keyof Fields) => ({
    id: key,
    name: key,
    value: fields[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => update(key, e.target.value),
    onBlur: () => blur(key),
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `${key}-error` : undefined,
    className: `input ${errors[key] ? 'input-error' : ''}`,
  });

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {isRegister ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isRegister ? 'Start keeping a simple log of your glucose readings.' : 'Sign in to view your readings and reports.'}
          </p>

          {errors.form && (
            <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errors.form}
            </div>
          )}

          <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
            {isRegister && (
              <div>
                <label htmlFor="name" className="label">Name</label>
                <input {...fieldProps('name')} autoComplete="name" maxLength={100} />
                {errors.name && <p id="name-error" className="field-error">{errors.name}</p>}
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input {...fieldProps('email')} type="email" autoComplete="email" inputMode="email" />
              {errors.email && <p id="email-error" className="field-error">{errors.email}</p>}
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input
                {...fieldProps('password')}
                type="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
              {errors.password ? (
                <p id="password-error" className="field-error">{errors.password}</p>
              ) : (
                isRegister && <p className="mt-1.5 text-xs text-slate-500">At least 8 characters.</p>
              )}
            </div>
            <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
              {submitting ? (isRegister ? 'Creating account…' : 'Signing in…') : isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          {isRegister ? 'Already have an account? ' : 'New to Sweety? '}
          <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-teal-700 hover:text-teal-800">
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </main>
  );
}
