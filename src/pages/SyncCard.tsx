import { useEffect, useState } from 'react';
import { sync, type SyncState } from '../sync/manager';

export function SyncCard() {
  const [state, setState] = useState<SyncState>(sync.state);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    const unsubscribe = sync.subscribe(setState);
    return () => {
      unsubscribe();
    };
  }, []);

  async function run(action: 'in' | 'up') {
    setBusy(true);
    setNote('');
    try {
      if (action === 'in') await sync.signIn(email, password);
      else {
        const result = await sync.signUp(email, password);
        if (result === 'confirm-email') setNote('Check your email and tap the confirmation link, then sign in here.');
      }
      setPassword('');
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!state.configured) {
    return (
      <section className="card">
        <h2>Sync</h2>
        <p className="muted">Sync isn't connected to a database yet. Everything is stored on this device.</p>
      </section>
    );
  }

  if (state.status === 'signed-out') {
    return (
      <form
        className="card form"
        onSubmit={(e) => {
          e.preventDefault();
          run('in');
        }}
      >
        <h2>Sync</h2>
        <p className="muted">Sign in to keep your phone and computer in step. Use the same account on every device.</p>
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {note && <p className="warn">{note}</p>}
        <div className="actions">
          <button className="primary" disabled={busy}>
            Sign in
          </button>
          <button type="button" disabled={busy || !email || password.length < 8} onClick={() => run('up')}>
            Create account
          </button>
        </div>
      </form>
    );
  }

  const last = state.lastSynced ? new Date(state.lastSynced) : null;
  return (
    <section className="card">
      <h2>Sync</h2>
      <p>
        Signed in as <strong>{state.email}</strong>
      </p>
      <p className={state.status === 'error' ? 'warn' : 'muted'}>
        {state.status === 'syncing' && 'Syncing…'}
        {state.status === 'error' && `Sync problem: ${state.error}`}
        {state.status === 'idle' &&
          (last
            ? `Last synced ${last.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${last.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
            : 'Ready')}
        {state.pending > 0 && ` · ${state.pending} changes waiting`}
      </p>
      <div className="actions">
        <button onClick={() => sync.syncNow()} disabled={state.status === 'syncing'}>
          Sync now
        </button>
        <button onClick={() => sync.signOut()}>Sign out</button>
      </div>
    </section>
  );
}
