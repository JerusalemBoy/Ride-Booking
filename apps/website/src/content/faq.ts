export const faq: { title: string; items: { q: string; a: string }[] }[] = [
  { title: 'Booking', items: [
    { q: 'How do I book a ride?', a: 'Open the app, choose a pickup and a destination, and compare the vehicles. Choose one, check the fare and how you will pay, and tap Book. We ask the nearest drivers first and widen the search if they are busy.' },
    { q: 'Can I book a ride for later?', a: 'Yes. Choose a time from 30 minutes to 7 days ahead. We start looking for a driver 15 minutes before your pickup time. A scheduled ride is not a promise that a driver will be free.' },
    { q: 'Can I add stops?', a: 'Yes, up to three between your pickup and your destination. Add them before you book, so that the fare includes them.' },
    { q: 'What happens if no driver is free?', a: 'The app tells you after about three minutes of searching. You are not charged.' },
    { q: 'Can I travel to another city?', a: 'Yes, with an intercity car, for trips up to 500 km. The pickup must be inside our service area.' },
  ] },
  { title: 'Fares and payment', items: [
    { q: 'Can the fare change after I book?', a: 'The fare you agree to is the fare you pay. Two things can change it: waiting beyond the free minutes adds a charge, and a trip that ends more than 500 metres early can cost less.' },
    { q: 'Why is the fare higher at some times?', a: 'At set peak hours the ride part of the fare is multiplied. The app shows this before you book, and the pricing page lists the hours.' },
    { q: 'How can I pay?', a: 'By cash, UPI, card or wallet. We never see or store your card number. In the demonstration, online payments are simulated and no money moves.' },
    { q: 'My payment failed. What now?', a: 'You were not charged. Open the trip and try again, or change to cash and pay the driver.' },
    { q: 'What does it cost to cancel?', a: 'It is free until two minutes after a driver accepts. After that there is a small fee, a share of the fare up to a fixed limit. The app shows the amount before you confirm, and it is added to your next fare.' },
  ] },
  { title: 'Safety', items: [
    { q: 'What is the trip code for?', a: 'It proves that you are in the right vehicle. Check the plate, get in, then tell the driver the 4 digits. The trip cannot start without them.' },
    { q: 'Does SOS call the police?', a: 'No. It alerts Navuka support and messages your emergency contacts. In danger, call 112 yourself first. The app has a button for it.' },
    { q: 'Can the driver see my phone number?', a: 'No. You and the driver write to each other inside the app, and neither sees the other’s number.' },
  ] },
  { title: 'Driving', items: [
    { q: 'What do I need to drive?', a: 'A driving licence, an identity document, a profile photo, the vehicle’s registration, insurance and commercial permit, and a photo of the vehicle.' },
    { q: 'How do I get paid?', a: 'Cash fares are paid straight to you. Your share of online fares goes to your balance, which you can withdraw in the app. In the demonstration, withdrawals are simulated.' },
    { q: 'Do I have to accept every request?', a: 'No. Each request shows what you earn and how far away the pickup is. If you decline, another driver is asked.' },
  ] },
  { title: 'Your account', items: [
    { q: 'How do I delete my account?', a: 'Choose Account, then Delete account, in the app. This removes your name, contact details and saved places for good. Ride and payment records stay without your name, as the law requires.' },
    { q: 'I left something in the vehicle. What can I do?', a: 'Send a message from the contact page, choose “Something I left behind”, and add the ride number from your receipt.' },
    { q: 'Which languages does the app speak?', a: 'English and Hindi. This website is in English for now.' },
  ] },
];
