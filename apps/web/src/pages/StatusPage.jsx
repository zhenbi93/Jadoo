import { useEffect } from 'react';
import { create } from 'zustand';

// Development page that checks whether the frontend can reach the Express API.
const useConnection = create((set) => ({
  status: 'Checking',
  async check() {
    set({ status: 'Checking' });
    try {
      const response = await fetch('/api/health');
      const healthy = response.ok && (await response.json()).status === 'ok';
      set({ status: healthy ? 'Connected' : 'Unable to connect' });
    } catch {
      set({ status: 'Unable to connect' });
    }
  },
}));

export default function StatusPage() {
  const { status, check } = useConnection();
  useEffect(() => { void check(); }, [check]);

  return (
    <main className="mx-auto max-w-lg px-6 py-16 text-slate-900">
      <h1 className="text-3xl font-semibold">Jadoo</h1>
      <p className="mt-6 rounded-lg border border-slate-200 p-4" role="status">
        Express API · {status}
      </p>
      <button className="mt-4 cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-white" onClick={check}>
        Check again
      </button>
    </main>
  );
}
