export const RIDE_STATUSES = [
  'requested', 'searching', 'driver_assigned', 'driver_approaching', 'driver_arrived', 'otp_verified',
  'ride_started', 'in_progress', 'completed', 'payment_pending', 'payment_completed', 'cancelled', 'disputed', 'refunded',
] as const;
export type RideStatus = (typeof RIDE_STATUSES)[number];

/** Mirrors the ride_transitions table, which has the final say. A test keeps the two equal. */
export const RIDE_TRANSITIONS: Record<RideStatus, readonly RideStatus[]> = {
  requested: ['searching', 'cancelled'],
  searching: ['driver_assigned', 'cancelled'],
  driver_assigned: ['driver_approaching', 'searching', 'cancelled'],
  driver_approaching: ['driver_arrived', 'searching', 'cancelled'],
  driver_arrived: ['otp_verified', 'searching', 'cancelled'],
  otp_verified: ['ride_started', 'cancelled'],
  ride_started: ['in_progress', 'completed'],
  in_progress: ['completed'],
  completed: ['payment_pending'],
  payment_pending: ['payment_completed', 'disputed'],
  payment_completed: ['disputed', 'refunded'],
  cancelled: [],
  disputed: ['payment_completed', 'payment_pending', 'refunded'],
  refunded: [],
};

export const canTransition = (from: RideStatus, to: RideStatus): boolean => RIDE_TRANSITIONS[from].includes(to);

/** A driver is committed to the ride in these states. */
export const DRIVER_LIVE_STATUSES: readonly RideStatus[] = [
  'driver_assigned', 'driver_approaching', 'driver_arrived', 'otp_verified', 'ride_started', 'in_progress',
];
export const EN_ROUTE_STATUSES: readonly RideStatus[] = ['driver_assigned', 'driver_approaching'];
export const ON_TRIP_STATUSES: readonly RideStatus[] = ['otp_verified', 'ride_started', 'in_progress'];
export const isLive = (s: RideStatus): boolean => s === 'searching' || DRIVER_LIVE_STATUSES.includes(s);
