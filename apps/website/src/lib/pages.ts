/** Every page, for the menus and the sitemap. */
export const SERVICES = [
  { path: '/services/bike-taxi', label: 'Bike taxi' }, { path: '/services/auto-rickshaw', label: 'Auto-rickshaw' }, { path: '/services/car-booking', label: 'Car booking' }, { path: '/services/parcel-delivery', label: 'Parcel delivery' },
];
export const MAIN = [
  { path: '/services', label: 'Services' }, { path: '/pricing', label: 'Pricing' }, { path: '/locations', label: 'Locations' }, { path: '/safety', label: 'Safety' }, { path: '/drive', label: 'Drive with us' }, { path: '/faq', label: 'Help' },
];
export const FOOTER = [
  { title: 'Ride', links: [...SERVICES, { path: '/pricing', label: 'Pricing' }, { path: '/locations', label: 'Service locations' }] },
  { title: 'Drive', links: [{ path: '/drive', label: 'Become a driver' }, { path: '/driver-terms', label: 'Driver terms' }] },
  { title: 'Company', links: [{ path: '/about', label: 'About us' }, { path: '/safety', label: 'Safety' }, { path: '/blog', label: 'Blog' }, { path: '/download', label: 'Download the app' }] },
  { title: 'Support', links: [{ path: '/faq', label: 'Questions and answers' }, { path: '/contact', label: 'Contact us' }, { path: '/grievance-redressal', label: 'Grievance redressal' }] },
];
export const POLICIES = [{ path: '/privacy', label: 'Privacy policy' }, { path: '/terms', label: 'Terms and conditions' }, { path: '/cancellation-and-refunds', label: 'Cancellation and refunds' }];
export const ALL = ['/', ...new Set([...MAIN, ...FOOTER.flatMap((f) => f.links), ...POLICIES].map((p) => p.path))];
