import { paths } from '../routes/paths.js';
import Placeholder from './Placeholder.jsx';

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-lg px-6 py-16 text-slate-900">
      <Placeholder
        title="Welcome back"
        figma="01"
        links={[
          { label: 'Log in (goes to My trips until authentication is added)', to: paths.trips() },
          { label: 'No account yet? Create one', to: paths.register() },
        ]}
      />
    </main>
  );
}
