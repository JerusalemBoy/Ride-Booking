'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Logo } from '@/components/logo';
import { Button, Field, Problem, useAction } from '@/components/ui';

export default function Login() {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const [mfa, setMfa] = useState<{ demo_code?: string } | null>(null);
  const [form, setForm] = useState({ email: '', password: '', code: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await fetch('/api/session', { method: 'POST', body: JSON.stringify({ email: form.email, password: form.password, ...(mfa ? { code: form.code } : {}) }) });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error.message);
      if (json.data.mfa_required) setMfa(json.data);
      else { router.push('/'); router.refresh(); }
    });
  };
  return <main className="grid min-h-dvh place-items-center p-4">
    <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-xl bg-surface p-6">
      <div className="flex items-center gap-3"><Logo /><h1 className="text-2xl font-semibold">Navuka Admin</h1></div>
      {!mfa ? <>
        <Field label="Email" type="email" autoComplete="username" required autoFocus value={form.email} onChange={set('email')} />
        <Field label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={set('password')} />
      </> : <>
        <Field key="code" label="Code from your authenticator app" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={form.code} onChange={set('code')} />
        {mfa.demo_code && <p className="rounded-lg bg-raised p-3 text-sm">Demonstration: your code is <strong className="num text-base">{mfa.demo_code}</strong>. A real account never shows it.</p>}
      </>}
      {error && <Problem>{error}</Problem>}
      <Button type="submit" kind="main" busy={busy} className="w-full">{mfa ? 'Sign in' : 'Continue'}</Button>
      {mfa && <Button className="w-full" onClick={() => { setMfa(null); setForm({ ...form, code: '' }); }}>Use another account</Button>}
    </form>
  </main>;
}
