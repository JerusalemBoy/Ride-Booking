'use client';
import { useState } from 'react';
import { Field, Problem, Select, Submit, text, useSend } from './form';

interface Options { full_name: string | null; cities: { id: string; name: string; categories: { code: string; name: string }[] | null }[]; documents: { code: string; name: string; is_mandatory: boolean }[] }
type Step = { at: 'phone' } | { at: 'code'; phone: string; challenge: string; demo?: string } | { at: 'details'; options: Options } | { at: 'done'; documents: Options['documents'] } | { at: 'known'; status: string };
const STATUS: Record<string, string> = { incomplete: 'Some documents are still missing.', pending: 'We are reviewing your application.', approved: 'You are approved and can go online.', rejected: 'Your application needs changes. The app shows which.', suspended: 'Your account is suspended. Contact support.' };

/** The same registration as in the driver app. Documents are added in the app, because they need a camera. */
export function DriverForm() {
  const { busy, failure, send, form, clear } = useSend();
  const [step, setStep] = useState<Step>({ at: 'phone' });
  const [city, setCity] = useState('');
  const number = { phone: 1, code: 2, details: 3 }[step.at as 'phone' | 'code' | 'details'];
  const restart = () => { clear(); setStep({ at: 'phone' }); };
  const f = (name: string) => failure?.fields[name];

  if (step.at === 'known') return <div role="status"><h3 className="text-2xl font-bold">This number is already registered</h3><p className="mt-2">{STATUS[step.status]} Sign in to the driver app with the same number to continue.</p><button type="button" onClick={restart} className="link mt-4 min-h-11 font-semibold">Use another number</button></div>;
  if (step.at === 'done') return (
    <div role="status"><h3 className="text-2xl font-bold">Your details are saved</h3><p className="mt-2">You cannot take rides yet. Sign in to the driver app with the same number and add these documents. A person on our team then reviews them.</p>
      <ul className="mt-4 list-disc space-y-1 pl-5">{step.documents.filter((d) => d.is_mandatory).map((d) => <li key={d.code}>{d.name}</li>)}</ul></div>
  );
  const cities = step.at === 'details' ? step.options.cities : [];
  const types = (cities.find((c) => c.id === city) ?? cities[0])?.categories ?? [];

  return (
    <form ref={form} key={step.at} noValidate className="space-y-5" onSubmit={async (e) => {
      e.preventDefault();
      const d = new FormData(e.currentTarget);
      if (step.at === 'phone') {
        const digits = text(d, 'phone').replace(/[^\d+]/g, '');
        const phone = digits.startsWith('+') ? digits : `+91${digits.replace(/^0/, '')}`;
        const r = await send('/api/driver/code', { phone });
        if (r) setStep({ at: 'code', phone, challenge: r.challenge_id, demo: r.demo_code });
      } else if (step.at === 'code') {
        const r = await send('/api/driver/verify', { challenge_id: step.challenge, code: text(d, 'code') });
        if (r?.registered) setStep({ at: 'known', status: r.status });
        else if (r) { setCity(r.cities[0]?.id ?? ''); setStep({ at: 'details', options: r }); }
      } else if (step.at === 'details') {
        const r = await send('/api/driver/details', { full_name: text(d, 'full_name'), city_id: city, vehicle: { registration_no: text(d, 'registration_no'), make: text(d, 'make'), model: text(d, 'model'), colour: text(d, 'colour'), is_electric: d.has('is_electric'), categories: d.getAll('categories').map(String), permit_expires_on: text(d, 'permit_expires_on') || undefined } });
        if (r) setStep({ at: 'done', documents: step.options.documents });
      }
    }}>
      <p className="text-soft">Step {number} of 3</p>
      {step.at === 'phone' && <Field label="Mobile number" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" hint="We send a code to check that it is yours. Without a country code we take it as an Indian number." error={f('phone')} />}
      {step.at === 'code' && <><p>We sent a code to {step.phone}. <button type="button" onClick={restart} className="link">Change the number</button></p>
        {step.demo && <p className="rounded-lg bg-marigold p-3 text-coal">Demonstration: no message was sent. Your code is <strong className="num">{step.demo}</strong>.</p>}
        <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus error={f('code') && 'Enter the 6 digits.'} /></>}
      {step.at === 'details' && <>
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Full name, as on your licence" name="full_name" autoComplete="name" autoFocus defaultValue={step.options.full_name ?? ''} maxLength={80} error={f('full_name') && 'Enter your full name.'} /><Select label="City" value={city} onChange={(e) => setCity(e.target.value)} options={cities.map((c) => [c.id, c.name])} /></div>
        <div className="grid gap-5 sm:grid-cols-2"><Field label="Registration number" name="registration_no" autoCapitalize="characters" autoComplete="off" placeholder="KA 01 AB 1234" maxLength={16} error={f('vehicle.registration_no')} /><Field label="Permit valid until" name="permit_expires_on" type="date" hint="Leave empty if you do not have a permit yet." error={f('vehicle.permit_expires_on')} /></div>
        <div className="grid gap-5 sm:grid-cols-3">{([['make', 'Make', 'Bajaj'], ['model', 'Model', 'RE'], ['colour', 'Colour', 'Green and yellow']] as const).map(([n, l, p]) => <Field key={n} label={l} name={n} placeholder={p} maxLength={30} error={f(`vehicle.${n}`) && 'Fill this in.'} />)}</div>
        <fieldset><legend className="mb-1 font-medium">Use it for</legend><div className="flex flex-wrap gap-2">{types.map((t) => <label key={t.code} className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 has-checked:border-brand has-checked:bg-tint"><input type="checkbox" name="categories" value={t.code} className="size-5 accent-[#0b5563]" />{t.name}</label>)}</div>{f('vehicle.categories') && <p className="mt-1 font-medium text-bad">Choose at least one.</p>}</fieldset>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="is_electric" className="size-5 accent-[#0b5563]" />It is an electric vehicle</label>
      </>}
      <Problem failure={failure} />
      {failure?.code === 'SESSION_ENDED' ? <button type="button" onClick={restart} className="link min-h-11 font-semibold">Start again</button> : <Submit busy={busy}>{step.at === 'phone' ? 'Send the code' : step.at === 'code' ? 'Continue' : 'Save my details'}</Submit>}
    </form>
  );
}
