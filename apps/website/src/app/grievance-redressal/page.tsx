import Link from 'next/link';
import { EnquiryForm, EnquiryStatus } from '@/components/enquiry';
import { cx, Missing, Section, Steps, Top, WRAP } from '@/components/parts';
import { company } from '@/lib/company';
import { meta } from '@/lib/seo';

export const metadata = meta('/grievance-redressal', 'Grievance redressal', 'Raise a grievance with Navuka, check its progress with your reference, and see who is responsible and how long it may take.');

export default function Grievance() {
  const o = company.grievanceOfficer;
  return (
    <>
      <Top title="Grievance redressal" path="/grievance-redressal" lead="If support has not solved your problem, raise a grievance here. You can also read the answer to any message you sent us." />
      <Section title="What happens to a grievance"><Steps items={[
        { title: 'You send it', body: 'The form gives you a reference at once.' }, { title: 'It goes to the front', body: 'Grievances stand before all other messages in our support queue.' },
        { title: 'We answer', body: 'Indian consumer rules give us 48 hours to acknowledge a complaint and one month to resolve it.' }, { title: 'You can go further', body: 'If you do not agree, the National Consumer Helpline is on 1915.' },
      ]} /></Section>
      <div className={cx(WRAP, 'grid gap-x-16 gap-y-14 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]')}>
        <section aria-labelledby="raise"><h2 id="raise" className="mb-6 text-2xl font-bold">Raise a grievance</h2><EnquiryForm grievance /></section>
        <div className="space-y-12">
          <section id="status" aria-labelledby="status-title"><h2 id="status-title" className="mb-6 text-2xl font-bold">Check a message</h2><EnquiryStatus /></section>
          <section><h2 className="text-xl font-semibold">Grievance officer</h2>{o ? <p className="mt-2">{o.name}<br /><a className="link" href={`mailto:${o.email}`}>{o.email}</a><br />{o.phone}</p> : <p className="mt-2"><Missing what="Officer" /><span className="mt-2 block text-soft">The company must appoint an officer and publish the name and contact details here before it opens.</span></p>}</section>
        </div>
      </div>
      <Section className="bg-tint" title="About a fare?" lead={<p>Open the trip in the app and choose “Question this fare”. That puts the ride under review and lets us refund it. See <Link href="/cancellation-and-refunds" className="link">cancellation and refunds</Link>.</p>} />
    </>
  );
}
