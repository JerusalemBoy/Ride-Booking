/** Read when the site is built. See "Website" in .env.example. */
export const SITE_URL = (process.env.SITE_URL || 'http://localhost:3001').replace(/\/$/, '');
/** False until the owner opens the service. While false, the site says it is a demonstration and asks search engines to stay away. */
export const SITE_LIVE = process.env.SITE_LIVE === 'true';
const link = (v: string | undefined) => (v?.startsWith('https://') ? v : null);
export const STORES = {
  passenger: { android: link(process.env.PASSENGER_ANDROID_URL), ios: link(process.env.PASSENGER_IOS_URL) },
  driver: { android: link(process.env.DRIVER_ANDROID_URL), ios: link(process.env.DRIVER_IOS_URL) },
};
