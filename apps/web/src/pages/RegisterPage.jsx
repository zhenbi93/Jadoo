import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthField, { FormAlert, SubmitButton, fieldErrorsFrom } from '../components/auth/AuthField.jsx';
import AuthLayout, { useGuestPage } from '../components/auth/AuthLayout.jsx';
import { paths } from '../routes/paths.js';
import { useAuth } from '../stores/auth.js';

// Same rules as registerSchema in apps/api/src/routes/auth.ts.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate({ name, email, password, confirm }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Enter your name.';
  else if (name.trim().length > 100) errors.name = 'Use at most 100 characters.';

  if (!email.trim()) errors.email = 'Enter your email address.';
  else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';

  if (password.length < 8) errors.password = 'Use at least 8 characters.';
  else if (password.length > 128) errors.password = 'Use at most 128 characters.';
  else if (!/\d/.test(password)) errors.password = 'Include at least one number.';

  if (!confirm) errors.confirm = 'Enter your password again.';
  else if (confirm !== password) errors.confirm = 'The passwords do not match.';
  return errors;
}

// Figma 02 · Create account. URL: ?next=<path> to go to after registering.
export default function RegisterPage() {
  const register = useAuth((state) => state.register);
  const navigate = useNavigate();
  const { status, next, rawNext } = useGuestPage();

  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);

  if (status === 'authenticated' && !submitting) return <Navigate to={next} replace />;

  const update = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    if (field === 'email') setEmailTaken(false);
  };

  async function submit(event) {
    event.preventDefault();
    setFormError(null);
    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await register(values.name.trim(), values.email.trim(), values.password);
      navigate(next, { replace: true });
    } catch (error) {
      if (error.code === 'EMAIL_TAKEN') {
        setFieldErrors({ email: error.message });
        setEmailTaken(true);
      } else {
        const serverFieldErrors = fieldErrorsFrom(error);
        if (Object.keys(serverFieldErrors).length > 0) setFieldErrors(serverFieldErrors);
        else setFormError(error.message);
      }
      setSubmitting(false);
    }
  }

  const loginLink = paths.login({ next: rawNext });

  return (
    <AuthLayout
      eyebrow="Create account"
      title="Start your notebook."
      subtitle="Plan your trips, record the days, and keep the memories in one place."
      footer={(
        <>
          Already have an account?{' '}
          <Link to={loginLink} className="text-rust underline">Log in</Link>
        </>
      )}
    >
      <form className="space-y-5" onSubmit={submit} noValidate>
        <FormAlert>{formError}</FormAlert>
        <AuthField
          label="Name"
          name="name"
          autoComplete="name"
          placeholder="Alex Morgan"
          maxLength={100}
          required
          autoFocus
          value={values.name}
          onChange={update('name')}
          error={fieldErrors.name}
        />
        <div>
          <AuthField
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={values.email}
            onChange={update('email')}
            error={fieldErrors.email}
          />
          {emailTaken && (
            <p className="mt-1 text-xs">
              <Link to={loginLink} className="text-rust underline">Log in instead</Link>
            </p>
          )}
        </div>
        <AuthField
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          maxLength={128}
          required
          hint="At least 8 characters, including a number."
          value={values.password}
          onChange={update('password')}
          error={fieldErrors.password}
        />
        <AuthField
          label="Confirm password"
          type="password"
          name="confirm"
          autoComplete="new-password"
          maxLength={128}
          required
          value={values.confirm}
          onChange={update('confirm')}
          error={fieldErrors.confirm}
        />
        <div className="pt-1">
          <SubmitButton busy={submitting} busyLabel="Creating account…">Create account</SubmitButton>
        </div>
      </form>
    </AuthLayout>
  );
}
