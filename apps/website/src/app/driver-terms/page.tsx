import Link from 'next/link';
import { Missing, Policy } from '@/components/parts';
import { cities } from '@/lib/api';
import { company } from '@/lib/company';
import { meta } from '@/lib/seo';

export const metadata = meta('/driver-terms', 'Driver terms', 'The terms for drivers on Navuka: documents, fares and commission, conduct, withdrawals and suspension.');

export default async function DriverTerms() {
  const city = (await cities())?.[0];
  return <Policy title="Driver terms" path="/driver-terms" lead="The agreement between Navuka and each person who drives with it." sections={[
    { id: 'relation', title: 'How we work together', body: <p>These terms are between you and {company.legalName ?? <Missing what="Company" />}. You use your own vehicle and choose when to go online. You may decline any request.</p> },
    { id: 'documents', title: 'Before you can drive', body: <>{city && <p>You must have, and keep valid: {new Intl.ListFormat('en').format(city.driver_documents.filter((d) => d.is_mandatory).map((d) => d.name.toLowerCase()))}.</p>}<p>A person reviews each document. You cannot go online until all are approved, and you get no rides once one has expired. False documents end the agreement.</p></> },
    { id: 'money', title: 'Fares and commission', body: <>{city && <p>Navuka keeps a share of the fare before tax. In {city.name} the sample rates are:</p>}{city && <ul>{city.categories.map((c) => <li key={c.code}>{c.name}: {c.commission_percent}%</li>)}</ul>}<p>Each request shows your share before you accept. The fare is set by Navuka’s server, and you may not ask the passenger for more.</p></> },
    { id: 'cash', title: 'Cash trips', body: <p>You keep the cash you collect. Our commission and the tax in it are taken from your balance.</p> },
    { id: 'withdraw', title: 'Withdrawals', body: <p>You can ask to withdraw your balance in the app, one request at a time. Our finance team reviews it. The time a withdrawal takes is <Missing what="Period" />.</p> },
    { id: 'conduct', title: 'On the trip', body: <ul><li>Drive the vehicle you registered, and do not let anyone else use your account.</li><li>Ask for the passenger’s trip code before you start.</li><li>Follow traffic law, and never drive after drinking or when tired.</li><li>Carry a second helmet if you drive a bike.</li><li>Do not refuse or treat anyone differently because of religion, caste, gender, disability or destination.</li><li>Do not contact a passenger after the trip.</li></ul> },
    { id: 'cancel', title: 'If you cannot do a ride', body: <p>You can give up a ride before it starts, and must choose a reason. We then look for another driver.</p> },
    { id: 'position', title: 'Your position', body: <p>We use your location only while you are online. The passenger sees it from the moment you accept until the ride ends. The <Link href="/privacy">privacy policy</Link> says more.</p> },
    { id: 'suspension', title: 'Suspension', body: <p>We may suspend you if a document expires, if passengers are at risk or if these terms are broken. The app shows the reason. You can <Link href="/grievance-redressal">raise a grievance</Link>.</p> },
    { id: 'insurance', title: 'Insurance', body: <p>The cover that Navuka provides for drivers is <Missing what="Insurance" />. Your own vehicle insurance must allow carrying passengers or goods for payment.</p> },
  ]} />;
}
