import type { Tone } from '@/components/parts';

export interface Service { slug: string; title: string; kind: string; tone: Tone; codes: string[]; description: string; lead: string; facts: { title: string; body: string }[]; know: { title: string; body: string }[]; permit?: string }
export const services: Service[] = [
  {
    slug: 'bike-taxi', title: 'Bike taxi', kind: 'bike', tone: 'marigold', codes: ['bike'],
    description: 'Book a bike taxi in Bengaluru with Navuka. One seat, a fare you see before you book, and a trip code only you have.',
    lead: 'One seat behind a rider, for short trips when the road is full. It is usually the lowest fare in the app.',
    facts: [{ title: 'One passenger', body: 'The seat is for one person. Bring a small bag that you can wear or hold.' }, { title: 'Wear the helmet', body: 'The law asks for a helmet on both seats. Ask the rider for one before you get on.' }, { title: 'A fixed fare', body: 'You agree to the fare when you book. The rider cannot raise it on the way.' }],
    know: [{ title: 'Check the plate first', body: 'The app shows the number plate, make and colour. Get on only if they match.' }, { title: 'Give your code when you are ready', body: 'The rider needs your 4-digit code to start the trip.' }, { title: 'Hold on with both hands', body: 'Keep your phone in a pocket or bag until you arrive.' }],
    permit: 'State law decides whether bike taxis may run. We switch this service off in any city where it is not allowed.',
  },
  {
    slug: 'auto-rickshaw', title: 'Auto-rickshaw', kind: 'auto', tone: 'auto', codes: ['auto'],
    description: 'Book an auto-rickshaw in Bengaluru with Navuka. Three seats, no bargaining, and the full fare on screen before you book.',
    lead: 'Three seats and no bargaining. The app shows the full fare before you book, and the driver sees the same trip.',
    facts: [{ title: 'Up to three passengers', body: 'There is room for three people, or two with shopping bags.' }, { title: 'The fare is settled first', body: 'You and the driver both know what the trip pays before it begins.' }, { title: 'Stops on the way', body: 'Add up to three stops when you book, and the fare covers them all.' }],
    know: [{ title: 'Stand where the driver can stop', body: 'Choose a pickup point away from a junction. You can move the pin on the map.' }, { title: 'Three minutes of waiting are free', body: 'After that a small charge applies for each minute. The app shows it before you book.' }, { title: 'Pay in cash or in the app', body: 'If you choose cash, the driver confirms that you paid.' }],
  },
  {
    slug: 'car-booking', title: 'Car booking', kind: 'economy', tone: 'river', codes: ['economy', 'premium', 'electric', 'intercity'],
    description: 'Book an everyday, premium, electric or intercity car from Bengaluru with Navuka, and see each fare side by side.',
    lead: 'Four seats, in an everyday car, a premium car or an electric one. For a trip out of the city, book an intercity car.',
    facts: [{ title: 'Car', body: 'The everyday choice, for up to four people and their bags.' }, { title: 'Premium car', body: 'A larger, more comfortable car, at a higher fare.' }, { title: 'Electric car', body: 'Runs on a battery. The fare is close to that of an everyday car.' }],
    know: [{ title: 'Plan an early start', body: 'Schedule a car from 30 minutes to 7 days ahead. We start looking for a driver 15 minutes before your time.' }, { title: 'Going out of the city', body: 'Choose a destination outside the city and the app offers an intercity car, for trips up to 500 km.' }, { title: 'Everyone wears a seat belt', body: 'The law asks for it in the front and the back.' }],
  },
  {
    slug: 'parcel-delivery', title: 'Parcel delivery', kind: 'parcel', tone: 'clay', codes: ['parcel'],
    description: 'Send a parcel across Bengaluru by bike with Navuka. See the price first and follow the rider on the map.',
    lead: 'A rider collects your package and takes it straight to the person you name. You follow it on the map.',
    facts: [{ title: 'Straight there', body: 'The rider carries your parcel on its own trip, not on a round with others.' }, { title: 'Follow the rider', body: 'See the position on the map, or share a link with the person who is waiting.' }, { title: 'Your code starts it', body: 'The rider needs your 4-digit code at pickup, so only the rider you booked can start the delivery.' }],
    know: [{ title: 'Pack it for a motorcycle', body: 'It must fit in a rider\u2019s box or bag and survive a bumpy road. Close it well.' }, { title: 'Name the recipient', body: 'We need their name and phone number, and a few words on what is inside.' }, { title: 'What you cannot send', body: 'No cash, medicine, liquids, animals or anything dangerous.' }],
  },
];
