import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthField, { FormAlert, SubmitButton, fieldErrorsFrom } from '../components/auth/AuthField.jsx';
import AuthLayout, { useGuestPage } from '../components/auth/AuthLayout.jsx';
import { paths } from '../routes/paths.js';
import { useAuth } from '../stores/auth.js';

function validate({ email, password }) {
  const errors = {};
  if (!email.trim()) errors.email = 'Enter your email address.';
  if (!password) errors.password = 'Enter your password.';
  return errors;
}

// Figma 01 · Welcome back. URL: ?next=<path> to return to after logging in.
export default function LoginPage() {
  const login = useAuth((state) => state.login);
  const navigate = useNavigate();
  const { status, next, rawNext } = useGuestPage();

  const [values, setValues] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated' && !submitting) return <Navigate to={next} replace />;

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

  async function submit(event) {
    event.preventDefault();
    setFormError(null);
    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await login(values.email.trim(), values.password);
      navigate(next, { replace: true });
    } catch (error) {
      const serverFieldErrors = fieldErrorsFrom(error);
      if (Object.keys(serverFieldErrors).length > 0) setFieldErrors(serverFieldErrors);
      else setFormError(error.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Log in"
      title="Welcome back."
      subtitle="Your next adventure is right where you left it."
      footer={(
        <>
          No account yet?{' '}
          <Link to={paths.register({ next: rawNext })} className="text-rust underline">Create one</Link>
        </>
      )}
    >
      <form className="space-y-5" onSubmit={submit} noValidate>
        <FormAlert>{formError}</FormAlert>
        <AuthField
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          autoFocus
          value={values.email}
          onChange={update('email')}
          error={fieldErrors.email}
        />
        <AuthField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={values.password}
          onChange={update('password')}
          error={fieldErrors.password}
        />
        <div className="pt-1">
          <SubmitButton busy={submitting} busyLabel="Logging in…">Log in</SubmitButton>
        </div>
      </form>
    </AuthLayout>
  );
}
