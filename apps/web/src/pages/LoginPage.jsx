import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { paths, safeNextPath } from '../routes/paths.js';
import { useAuth } from '../stores/auth.js';

// Working login form so the app can be used. The Figma design (screen 01) is still to be implemented.
export default function LoginPage() {
  const status = useAuth((state) => state.status);
  const load = useAuth((state) => state.load);
  const login = useAuth((state) => state.login);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNextPath(searchParams.get('next')) ?? paths.trips();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === 'unknown') void load();
  }, [status, load]);

  if (status === 'authenticated' && !submitting) return <Navigate to={next} replace />;

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (loginError) {
      setError(loginError.message);
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-6 py-20">
      <p className="text-2xl text-brand">Jadoo.</p>
      <h1 className="mt-6 font-serif text-3xl font-bold">Welcome back.</h1>
      <p className="mt-2 text-sm text-muted">Your next adventure is right where you left it.</p>

      <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
        <label className="block text-[13px]">
          Email address
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 block w-full rounded-[9px] border border-line bg-white px-4 py-3 text-sm"
          />
        </label>
        <label className="block text-[13px]">
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-2 block w-full rounded-[9px] border border-line bg-white px-4 py-3 text-sm"
          />
        </label>
        {error && <p className="text-[13px] text-rust" role="alert">{error}</p>}
        <button
          type="submit"
          disabled={submitting}
          className="w-full cursor-pointer rounded-[9px] bg-brand py-3 text-[13px] text-ink disabled:cursor-wait disabled:opacity-70"
        >
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="mt-6 text-[13px]">
        No account yet? <Link to={paths.register()} className="text-rust underline">Create one</Link>
      </p>
    </main>
  );
}
