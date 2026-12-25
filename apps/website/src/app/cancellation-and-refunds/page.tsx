import Link from 'next/link';
import { Policy } from '@/components/parts';
import { cities } from '@/lib/api';
import { money } from '@/lib/format';
import { meta } from '@/lib/seo';

export const metadata = meta('/cancellation-and-refunds', 'Cancellation and refund policy', 'When cancelling a Navuka ride is free, what it costs later, and how to ask for a refund.');

export default async function Refunds() {
  const city = (await cities())?.[0];
  const c = city?.categories[0];
  return <Policy title="Cancellation and refunds" path="/cancellation-and-refunds" lead="When cancelling is free, what it costs later, and how to get money back." sections={[
    { id: 'you', title: 'If you cancel', body: <>{c && city ? <ul><li>Before a driver accepts: free.</li><li>Within {c.cancel_grace_seconds / 60} minutes after a driver accepts: free.</li><li>Later, until the trip starts: {c.cancel_percent}% of the fare, at most {money(c.cancel_max_minor, city.currency)}.</li></ul> : <p>Cancelling is free until shortly after a driver accepts. The app shows any fee before you confirm.</p>}<p>The app shows the exact fee before you confirm. It is added to your next fare as its own line, and it goes to the driver who set out for you.</p></> },
    { id: 'driver', title: 'If the driver cancels', body: <p>You pay nothing. We look for another driver at once, and the fare you agreed to stays the same.</p> },
    { id: 'none', title: 'If no driver is found', body: <p>The booking ends and you are not charged.</p> },
    { id: 'after', title: 'Once the trip has started', body: <p>A trip under way cannot be cancelled. Ask the driver to stop at a safe place and end the trip. If that is more than 500 metres from your destination, you pay for the distance you travelled if that costs less.</p> },
    { id: 'ask', title: 'How to ask for a refund', body: <><ol><li>Open the trip in the app and choose “Question this fare”.</li><li>Say what is wrong. The ride goes under review.</li><li>A person reads it and answers in the app, with a full or part refund if it is due.</li></ol><p>No app at hand? Use the <Link href="/contact">contact form</Link> with your ride number.</p></> },
    { id: 'how', title: 'How the money comes back', body: <ul><li><strong>Paid online:</strong> to the same card, UPI account or wallet. Your bank may take a few working days to show it.</li><li><strong>Paid in cash:</strong> as Navuka credit, used on your next ride.</li></ul> },
    { id: 'failed', title: 'Failed payments', body: <p>If a payment fails, the app says that you were not charged. If your bank still shows the amount, it is normally released by the bank. Send us the ride number if it is not.</p> },
    { id: 'disagree', title: 'If you disagree', body: <p>You can <Link href="/grievance-redressal">raise a grievance</Link>.</p> },
  ]} />;
}
