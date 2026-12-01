import { paths } from '../routes/paths.js';
import Placeholder from './Placeholder.jsx';

export default function RegisterPage() {
  return (
    <main className="mx-auto max-w-lg px-6 py-16 text-slate-900">
      <Placeholder
        title="Create your account"
        figma="02"
        links={[
          { label: 'Create account (goes to My trips until authentication is added)', to: paths.trips() },
          { label: 'Already have an account? Log in', to: paths.login() },
        ]}
      />
    </main>
  );
}
