import { create } from 'zustand'
import type { SeatMap, PassengerDetail, Profile } from '@/lib/types'

interface BookingState {
  // Selected seats
  selectedSeats: SeatMap[]
  addSeat: (seat: SeatMap) => void
  removeSeat: (seatNumber: string) => void
  clearSeats: () => void

  // Passenger details
  passengers: PassengerDetail[]
  setPassengers: (passengers: PassengerDetail[]) => void

  // Lock timer
  lockExpiresAt: Date | null
  setLockExpiry: (date: Date | null) => void

  // User profile
  profile: Profile | null
  setProfile: (profile: Profile | null) => void

  // Search
  searchFrom: string
  searchTo: string
  searchDate: string
  setSearch: (from: string, to: string, date: string) => void

  // Theme
  theme: 'light' | 'dark'
  toggleTheme: () => void
  setTheme: (theme: 'light' | 'dark') => void
}

export const useBookingStore = create<BookingState>((set) => ({
  selectedSeats: [],
  addSeat: (seat) =>
    set((state) => ({
      selectedSeats: [...state.selectedSeats, seat],
    })),
  removeSeat: (seatNumber) =>
    set((state) => ({
      selectedSeats: state.selectedSeats.filter(
        (s) => s.seat_number !== seatNumber
      ),
    })),
  clearSeats: () => set({ selectedSeats: [], passengers: [] }),

  passengers: [],
  setPassengers: (passengers) => set({ passengers }),

  lockExpiresAt: null,
  setLockExpiry: (date) => set({ lockExpiresAt: date }),

  profile: null,
  setProfile: (profile) => set({ profile }),

  searchFrom: '',
  searchTo: '',
  searchDate: '',
  setSearch: (from, to, date) =>
    set({ searchFrom: from, searchTo: to, searchDate: date }),

  theme: 'light',
  toggleTheme: () =>
    set((state) => ({
      theme: state.theme === 'light' ? 'dark' : 'light',
    })),
  setTheme: (theme) => set({ theme }),
}))
