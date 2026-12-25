'use client';
import { buttonClass, Section } from '@/components/parts';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Section title="This page did not load" lead={<p>Something went wrong on our side. Try again in a moment.</p>}><button type="button" onClick={reset} className={buttonClass.main}>Try again</button></Section>;
}
