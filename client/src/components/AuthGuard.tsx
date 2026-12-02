import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isFirebaseConfigured } from '../lib/firebase';

export function AuthGuard({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (!isFirebaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
        <div className="max-w-md rounded-2xl border border-amber-500/30 bg-slate-900 p-6 text-slate-200 shadow-xl">
          <h1 className="text-lg font-semibold text-amber-400">Firebase Setup Required</h1>
          <p className="mt-2 text-sm text-slate-300">
            Copy <code className="rounded bg-slate-800 px-1.5 py-0.5">client/.env.example</code> to{' '}
            <code className="rounded bg-slate-800 px-1.5 py-0.5">client/.env</code> and add your
            Firebase Web App credentials.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
