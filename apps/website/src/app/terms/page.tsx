import Link from 'next/link';
import { Missing, Policy } from '@/components/parts';
import { company } from '@/lib/company';
import { meta } from '@/lib/seo';

export const metadata = meta('/terms', 'Terms and conditions', 'The terms for passengers and senders who use Navuka: accounts, fares, conduct, parcels and responsibility.');

export default function Terms() {
  return <Policy title="Terms and conditions" path="/terms" lead="The agreement between you and Navuka when you book a ride or send a parcel." sections={[
    { id: 'parties', title: 'Who this is between', body: <p>These terms are between you and {company.legalName ?? <Missing what="Company" />}. Navuka connects you with independent drivers. The driver provides the ride.</p> },
    { id: 'account', title: 'Your account', body: <ul><li>You must be 18 or older.</li><li>Use your own phone number or email, and keep sign-in codes to yourself.</li><li>You are responsible for rides booked from your account, including rides for other people.</li></ul> },
    { id: 'booking', title: 'Booking and fares', body: <><p>The app shows the full fare before you book. When you book, you agree to pay it. Waiting beyond the free minutes adds a charge at the rate shown. If the trip ends more than 500 metres early, a lower fare may apply.</p><p>A booking is confirmed when a driver accepts it. A scheduled ride is a request for that time, and we cannot promise that a driver will be free.</p></> },
    { id: 'paying', title: 'Paying', body: <p>Pay in cash, or through the payment methods in the app. If an online payment fails, the fare is still due: try again, or pay the driver in cash.</p> },
    { id: 'cancelling', title: 'Cancelling and refunds', body: <p>The <Link href="/cancellation-and-refunds">cancellation and refund policy</Link> is part of these terms.</p> },
    { id: 'conduct', title: 'On the trip', body: <ul><li>Check the number plate before you get in, and give your trip code only to that driver.</li><li>Wear a helmet or a seat belt, as the law asks.</li><li>Do not bring more people than there are seats.</li><li>Do not threaten, harass or discriminate against a driver, and do not ask a driver to break a traffic rule.</li><li>Do not smoke, drink alcohol or carry anything illegal or dangerous.</li></ul> },
    { id: 'parcels', title: 'Parcels', body: <><p>Pack the parcel well, describe it truthfully and name a recipient who can be reached. You may not send cash, medicine, liquids, animals, or anything dangerous or illegal.</p><p>The amount we pay for a lost or damaged parcel is <Missing what="Limit" />.</p></> },
    { id: 'safety', title: 'Emergencies', body: <p>The SOS button alerts Navuka support and your emergency contacts. It does not contact the police or an ambulance. In danger, call 112.</p> },
    { id: 'suspension', title: 'Suspending an account', body: <p>We may suspend an account that is used for fraud, puts someone at risk or breaks these terms. We tell you why unless the law forbids it, and you can <Link href="/grievance-redressal">raise a grievance</Link>.</p> },
    { id: 'responsibility', title: 'Our responsibility', body: <p>Nothing in these terms takes away the rights that consumer or transport law gives you. The limits of our liability, and the insurance that covers passengers, are <Missing what="Terms" />. A lawyer must write this part.</p> },
    { id: 'changes', title: 'Changes and law', body: <p>We will tell you in the app before a change takes effect. Indian law applies. The court with jurisdiction is <Missing what="Court" />.</p> },
  ]} />;
}
