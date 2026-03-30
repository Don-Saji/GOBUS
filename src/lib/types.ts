export interface Profile {
  id: string
  full_name: string
  phone: string
  role: 'user' | 'admin'
  created_at: string
  updated_at: string
}

export interface Bus {
  id: string
  name: string
  bus_number: string
  type: 'sleeper' | 'seater' | 'AC' | 'non-AC'
  total_seats: number
  amenities: string[]
  operator_name: string
  created_at: string
  updated_at: string
}

export interface Route {
  id: string
  origin: string
  destination: string
  distance_km: number
  base_price: number
  created_at: string
  updated_at: string
}

export interface Schedule {
  id: string
  bus_id: string
  route_id: string
  departure_time: string
  arrival_time: string
  travel_date: string
  available_seats: number
  status: 'active' | 'cancelled'
  ticket_price: number
  created_at: string
  updated_at: string
  // Joined
  bus?: Bus
  route?: Route
}

export interface SeatMap {
  id: string
  schedule_id: string
  seat_number: string
  seat_type: 'window' | 'aisle'
  status: 'available' | 'locked' | 'booked'
  locked_by: string | null
  locked_until: string | null
  created_at: string
}

export interface Booking {
  id: string
  user_id: string
  schedule_id: string
  seats: string[]
  passenger_details: PassengerDetail[]
  total_price: number
  status: 'pending' | 'confirmed' | 'cancelled'
  booking_reference: string
  created_at: string
  updated_at: string
  // Joined
  schedule?: Schedule
}

export interface PassengerDetail {
  name: string
  age: number
  gender: 'male' | 'female' | 'other'
  seat_number: string
}

export interface Passenger {
  id: string
  booking_id: string
  name: string
  age: number
  gender: 'male' | 'female' | 'other'
  seat_number: string
  created_at: string
}

export interface SearchParams {
  from: string
  to: string
  date: string
}

export interface SearchFilters {
  priceRange: [number, number]
  departureTime: string[]
  busType: string[]
  sortBy: 'price' | 'duration' | 'departure'
  sortOrder: 'asc' | 'desc'
}
