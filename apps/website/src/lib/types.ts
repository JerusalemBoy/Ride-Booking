export interface Place { id: string; name: string; lat: number; lng: number; in_area: boolean }
export interface Category {
  code: string; name: string; service: 'ride' | 'parcel' | 'intercity'; seats: number;
  base_minor: number; included_metres: number; per_km_minor: number; per_minute_minor: number; minimum_minor: number; booking_fee_minor: number;
  free_waiting_seconds: number; waiting_minute_minor: number; tax_percent: number; max_surge: number;
  cancel_grace_seconds: number; cancel_percent: number; cancel_max_minor: number; commission_percent: number;
}
export interface Peak { label: string; days: number[]; starts_at: string; ends_at: string; multiplier: number }
export interface City {
  slug: string; name: string; country: string; currency: string; timezone: string; emergency_number: string; lat: number; lng: number;
  boundary: { type: 'Polygon'; coordinates: [number, number][][] } | null; places: Place[]; categories: Category[]; peak_hours: Peak[];
  driver_documents: { name: string; is_mandatory: boolean; requires_expiry: boolean }[];
}
export interface Fare {
  base_minor: number; distance_minor: number; time_minor: number; minimum_adjustment_minor: number; surge_multiplier: number; surge_minor: number;
  booking_fee_minor: number; tax_bps: number; tax_minor: number; rounding_minor: number; total_minor: number;
}
export interface FareResult {
  from: string; to: string; currency: string; distance_metres: number; intercity: boolean; surge_multiplier: number; route_simulated: boolean;
  options: { category: string; name: string; seats: number; duration_seconds: number; fare: Fare }[];
}
