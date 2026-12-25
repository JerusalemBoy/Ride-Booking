import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Post { slug: string; title: string; summary: string; published: string; kind: string; body: ReactNode }
/** Newest first. To add a post, add an entry here. The list, its page and the sitemap follow. */
export const posts: Post[] = [
  {
    slug: 'how-a-fare-is-worked-out', title: 'How a Navuka fare is worked out', kind: 'economy', published: '2026-12-25',
    summary: 'Base fare, distance, time, peak hours and tax: a worked example, line by line.',
    body: <>
      <p>A fare on Navuka has the same parts every time. You can open any fare in the app and see each part on its own line. Here is one worked through, with the sample prices of our demonstration.</p>
      <h2>A car, for 8 kilometres</h2>
      <p>Take a car trip of 8 km that lasts 22 minutes, outside peak hours.</p>
      <ul><li><strong>Base fare: ₹60.</strong> It includes the first 3 km.</li><li><strong>Distance: ₹80.</strong> The other 5 km cost ₹16 each.</li><li><strong>Time: ₹33.</strong> Each of the 22 minutes costs ₹1.50.</li><li><strong>Tax: ₹8.65.</strong> That is 5% of ₹173.</li></ul>
      <p>The sum is ₹181.65. We round to the nearest rupee, so you pay ₹182.</p>
      <h2>When the trip is short</h2>
      <p>A driver’s effort does not shrink to nothing on a short trip, so each vehicle type has a lowest fare. If the parts add up to less, the receipt shows a line called “Minimum fare top-up” with the difference.</p>
      <h2>In peak hours</h2>
      <p>At set hours the ride part of the fare is multiplied. In the example, a peak rate of 1.2 adds ₹34.60 before tax. The app shows it as its own line before you book, and each vehicle type has a limit that the price cannot pass.</p>
      <h2>Why the fare does not move afterwards</h2>
      <p>Our server works out the fare and keeps it for 10 minutes. Booking refers to that saved fare. Nobody can change it on the way: not the driver, not the app, and not heavy traffic. Only extra waiting can add to it, and a trip that ends well short of the destination can cost less.</p>
      <p>You can try it with your own trip on the <Link href="/pricing">pricing page</Link>.</p>
    </>,
  },
  {
    slug: 'what-happens-when-you-press-sos', title: 'What happens when you press SOS', kind: 'bike', published: '2026-12-25',
    summary: 'Who sees the alert, what they see, and why you should call 112 first.',
    body: <>
      <p>An SOS button is only useful if you know what it does. Ours does three things, and there is one thing it does not do.</p>
      <h2>What it does not do</h2>
      <p>It does not call the police, an ambulance or the fire service. We have no link to them. If you are in danger, call 112 yourself first. That number works across India, and the SOS screen has a button for it.</p>
      <h2>What it does</h2>
      <ol><li><strong>It alerts Navuka support.</strong> The alert goes to the top of their screen, with your trip, your driver’s details and your position if location is on.</li><li><strong>It messages your emergency contacts.</strong> You can save up to three. The message asks them to call you.</li><li><strong>It tells you what was done.</strong> The screen says how many messages went out. If none could be sent, it says that.</li></ol>
      <p>In our demonstration, those messages are simulated: they are recorded and not sent. The app says so on the screen.</p>
      <h2>Prepare before you need it</h2>
      <p>Add your contacts under Account, then Emergency contacts. When you travel late, use Share trip as well. The person you choose can follow the vehicle on a map, without installing anything.</p>
      <p>The <Link href="/safety">safety page</Link> lists every safety feature with its limits.</p>
    </>,
  },
  {
    slug: 'how-we-choose-a-driver', title: 'How we choose a driver for your ride', kind: 'auto', published: '2026-12-25',
    summary: 'The search begins close to you and widens. Distance matters most, but not alone.',
    body: <>
      <p>When you tap Book, the app does not shout your request to the whole city. It asks a few drivers at a time, beginning close to you.</p>
      <h2>Who can be asked</h2>
      <p>A driver must be online, with a position from the last minute, and must not be on another trip. The vehicle must be the type you chose. Every document must be approved and in date, and so must the permit. If you have blocked a driver, we leave that driver out.</p>
      <h2>Who is asked first</h2>
      <p>We put drivers in order by the time they need to reach you. The rating counts too, and so does how long a driver has waited since the last trip, so work is spread more fairly.</p>
      <h2>How far we look</h2>
      <p>The search starts within 2 km of your pickup. Up to three drivers see the request, and each has 20 seconds to answer. If nobody accepts, we look within 4 km, then 6, then 8. After three minutes we stop, tell you, and charge nothing.</p>
      <h2>What if two accept at once?</h2>
      <p>Only one can win. The first answer locks the ride, and the others see that it is gone. We test this with 30 drivers who accept at the same moment.</p>
      <h2>What the driver sees</h2>
      <p>Each request shows what the driver earns, how far away you are and how long the trip is. Drivers can decline. That is why a very short or very distant pickup sometimes takes longer.</p>
    </>,
  },
];
