import Link from 'next/link';
import { Facts, Logo, Missing, Section, Top } from '@/components/parts';
import { CityScene } from '@/components/scene';
import { company } from '@/lib/company';
import { meta } from '@/lib/seo';

export const metadata = meta('/about', 'About us', 'What Navuka is, where the name comes from, how the company plans to earn money and what stage it has reached.');

export default function About() {
  return (
    <>
      <Top title="About Navuka" path="/about" lead="Navuka connects people who need a ride, or need something carried, with drivers who own their vehicle." art={<Logo className="my-10 w-40 md:w-56" />} />
      <Section><div className="prose"><h2 className="!mt-0">Where the name comes from</h2><p>Navuka joins two words: <em>nauka</em>, a boat, and <em>nav</em>, to find the way. Our mark is a boat under a rising sun. Together they also look like the pin on a map.</p>
        <h2>How we want to work</h2><p>We say what a trip costs before you book it. We tell drivers what they earn before they accept. When a feature cannot do something, we say that too, above all in an emergency.</p></div></Section>
      <CityScene className="h-64 bg-[var(--s-sky)] sm:h-80" />
      <Section title="How Navuka earns money" lead={<p>We take a share of each completed fare, and the driver keeps the rest. The shares are on the <Link href="/drive" className="link">driver page</Link>. Passengers see every charge on the fare.</p>} />
      <Section className="bg-tint" title="Where we are today"><Facts items={[
        { title: 'Working as a demonstration', body: 'The passenger app, driver app, dashboard and this website run together, with simulated drivers and payments.' },
        { title: 'Not licensed yet', body: 'Carrying passengers in India needs an aggregator licence from the state. Navuka does not have one and has carried nobody.' },
        { title: 'Starting with Bengaluru', body: 'Other cities follow when local rules, insurance and drivers are in place.' },
      ]} /><p className="mt-10">Company behind Navuka: {company.legalName ?? <Missing what="Company" />}{company.address && `, ${company.address}`}</p></Section>
    </>
  );
}
