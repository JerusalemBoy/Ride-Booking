import Link from 'next/link';
import { EnquiryForm } from '@/components/enquiry';
import { cx, Missing, Top, WRAP } from '@/components/parts';
import { company } from '@/lib/company';
import { meta } from '@/lib/seo';

export const metadata = meta('/contact', 'Contact us', 'Send Navuka a question, a complaint or a report of a lost item, and read the answer with your reference.');

export default function Contact() {
  return (
    <>
      <Top title="Contact us" path="/contact" lead="Send a message here and you get a reference at once. Use it to read our answer." />
      <div className={cx(WRAP, 'grid gap-x-16 gap-y-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]')}>
        <section aria-labelledby="write"><h2 id="write" className="mb-6 text-2xl font-bold">Write to us</h2><EnquiryForm /></section>
        <div className="space-y-8">
          <section className="rounded-2xl bg-marigold p-5 text-coal"><h2 className="text-xl font-bold">In danger?</h2><p className="mt-1">Call <a href="tel:112" className="font-bold underline underline-offset-4">112</a>, the national emergency number in India. Navuka cannot call the police or an ambulance for you.</p></section>
          <section><h2 className="text-xl font-semibold">On a trip now?</h2><p className="mt-1">Open Safety or Help in the app. Support then sees your trip and can answer you there.</p></section>
          <section><h2 className="text-xl font-semibold">Company details</h2><dl className="mt-2 space-y-2">{([['Company', company.legalName], ['Address', company.address], ['Email', company.supportEmail], ['Phone', company.supportPhone]] as const).map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd>{v ?? <Missing what={k} />}</dd></div>)}</dl></section>
          <p>Not happy with an answer? Use <Link href="/grievance-redressal" className="link">grievance redressal</Link>.</p>
        </div>
      </div>
    </>
  );
}
