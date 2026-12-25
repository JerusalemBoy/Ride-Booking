import Link from 'next/link';
import { Facts, Section, Top } from '@/components/parts';
import { meta } from '@/lib/seo';

export const metadata = meta('/safety', 'Safety', 'How Navuka checks drivers, how the trip code, trip sharing and SOS work, and what each of them cannot do.');

const CodeCard = () => <svg viewBox="0 0 400 250" className="w-full max-w-sm" role="img" aria-label="Drawing of a phone that shows a trip code"><rect x="30" y="20" width="340" height="250" rx="34" fill="#10262b" /><rect x="44" y="34" width="312" height="236" rx="22" fill="#fff" /><rect x="64" y="60" width="272" height="96" rx="14" fill="#ffb02e" /><text x="82" y="92" fontSize="20" fontWeight="600" fill="#10262b">Your trip code</text><text x="82" y="138" fontSize="42" fontWeight="700" letterSpacing="10" fill="#10262b">4 7 1 9</text><rect x="64" y="174" width="128" height="44" rx="8" fill="none" stroke="#10262b" strokeWidth="3" /><text x="128" y="203" fontSize="20" fontWeight="700" textAnchor="middle" fill="#10262b">KA01DM0001</text><circle cx="312" cy="196" r="22" fill="#0b5563" /><path d="m302 196 7 8 14-16" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export default function Safety() {
  return (
    <>
      <Top title="Safety" path="/safety" lead="What the app does to protect you, and where it stops. Knowing the limits is part of staying safe." art={<CodeCard />} />
      <div className="bg-marigold text-coal"><p className="mx-auto max-w-6xl px-5 py-5 text-lg font-medium sm:px-8">In danger, call <a href="tel:112" className="font-bold underline underline-offset-4">112</a> first. Navuka cannot call the police or an ambulance for you.</p></div>
      <Section title="Before the trip"><Facts items={[
        { title: 'Drivers are reviewed', body: 'A person on our team checks the licence, identity, registration, insurance, permit and photos. A driver cannot go online until all are approved and in date.' },
        { title: 'You see who is coming', body: 'The app shows the driver’s name and rating, with the vehicle’s make, colour and number plate.' },
        { title: 'Your code starts the trip', body: 'Check the plate, get in, then say your 4-digit code. Do not give it to anyone who calls or messages you.' },
      ]} /></Section>
      <Section className="bg-tint" title="During the trip"><Facts items={[
        { title: 'Share the trip', body: 'Send a link to someone you trust. It works in any browser, and shows the route, the plate and the position until an hour after the trip.' },
        { title: 'Message without your number', body: 'You and the driver write to each other in the app. Neither sees the other’s phone number, and the chat closes when the ride ends.' },
        { title: 'Raise an SOS', body: 'Our support team sees an alert with your trip and position. The app also messages up to three emergency contacts and shows a button to call 112.' },
      ]} /></Section>
      <Section title="After the trip"><Facts items={[
        { title: 'Rate the driver', body: 'Your stars count towards the driver’s rating, which later passengers see.' },
        { title: 'Block a driver', body: 'You will not be matched with that driver again. You can undo it in your account.' },
        { title: 'Report a problem', body: <>Report suspicious behaviour or an accident from the trip itself. If you are not happy with the answer, <Link href="/grievance-redressal" className="link">raise a grievance</Link>.</> },
      ]} /></Section>
      <Section className="on-dark bg-river text-white" title="What we do not do" lead={<p className="text-white/90">Navuka is a demonstration today, and these limits are real.</p>}><Facts items={[
        { title: 'No link to emergency services', body: 'An SOS does not reach the police, an ambulance or the fire service.' },
        { title: 'No police check of drivers', body: 'We look at documents. We do not yet confirm them with the police or a transport office.' },
        { title: 'Messages are simulated', body: 'In the demonstration, texts to emergency contacts are recorded and not sent. The app says so on the SOS screen.' },
      ]} /></Section>
    </>
  );
}
