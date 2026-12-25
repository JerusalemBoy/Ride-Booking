/** Socket.IO event names sent from the server to the apps. */
export const EVENTS = {
  rideUpdated: 'ride:updated',         // {ride_id, status}
  driverLocation: 'ride:location',     // {ride_id, lat, lng, heading, eta_seconds, simulated}
  rideMessage: 'ride:message',         // {ride_id, id}
  offerNew: 'offer:new',               // {offer_id}
  offerClosed: 'offer:closed',         // {offer_id, reason}
  notification: 'notification:new',    // {id, type}
  adminChanged: 'admin:changed',       // {topic}
} as const;

export const rooms = {
  user: (id: string) => `user:${id}`,
  ride: (id: string) => `ride:${id}`,
  admin: 'admin',
};
export interface BusMessage { rooms: string[]; event: string; payload: unknown }
export const BUS_CHANNEL = 'navuka:events';
