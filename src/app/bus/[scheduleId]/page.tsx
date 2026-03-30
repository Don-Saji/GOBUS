'use client'

import { useState, useEffect, useCallback, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useBookingStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  Bus as BusIcon,
  Clock,
  MapPin,
  ArrowRight,
  Timer,
  Info,
  AlertTriangle,
} from 'lucide-react'
import { formatPrice, formatTime, formatDuration } from '@/lib/utils'
import { toast } from 'sonner'
import type { Schedule, SeatMap } from '@/lib/types'

export default function BusSeatPage({ params }: { params: Promise<{ scheduleId: string }> }) {
  const { scheduleId } = use(params)
  const router = useRouter()
  const { selectedSeats, addSeat, removeSeat, clearSeats, lockExpiresAt, setLockExpiry } = useBookingStore()
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [seats, setSeats] = useState<SeatMap[]>([])
  const [loading, setLoading] = useState(true)
  const [lockingSeats, setLockingSeats] = useState(false)
  const [countdown, setCountdown] = useState<number>(0)

  const supabase = createClient()

  const fetchData = useCallback(async () => {
    // Fetch schedule
    const { data: scheduleData } = await supabase
      .from('schedules')
      .select('*, bus:buses(*), route:routes(*)')
      .eq('id', scheduleId)
      .single()

    if (scheduleData) setSchedule(scheduleData)

    // Fetch seats
    const { data: seatData } = await supabase
      .from('seat_map')
      .select('*')
      .eq('schedule_id', scheduleId)
      .order('seat_number', { ascending: true })

    if (seatData) {
      // Auto-release expired locks on client-side display
      const now = new Date()
      const processed = seatData.map((seat: SeatMap) => {
        if (seat.status === 'locked' && seat.locked_until && new Date(seat.locked_until) < now) {
          return { ...seat, status: 'available' as const, locked_by: null, locked_until: null }
        }
        return seat
      })
      setSeats(processed)
    }
    setLoading(false)
  }, [scheduleId, supabase])

  // Initial fetch
  useEffect(() => {
    clearSeats()
    fetchData()
  }, [fetchData, clearSeats])

  // Realtime subscription for seat updates
  useEffect(() => {
    const channel = supabase
      .channel(`seats-${scheduleId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'seat_map',
        filter: `schedule_id=eq.${scheduleId}`,
      }, (payload) => {
        setSeats(prev =>
          prev.map(s =>
            s.id === payload.new.id ? { ...s, ...payload.new } : s
          )
        )
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [scheduleId, supabase])

  // Countdown timer
  useEffect(() => {
    if (!lockExpiresAt) return

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((lockExpiresAt.getTime() - Date.now()) / 1000))
      setCountdown(remaining)

      if (remaining <= 0) {
        clearSeats()
        setLockExpiry(null)
        toast.warning('Seat lock expired. Please select seats again.')
        fetchData()
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [lockExpiresAt, clearSeats, setLockExpiry, fetchData])

  const handleSeatClick = async (seat: SeatMap) => {
    if (seat.status === 'booked' || seat.status === 'locked') return

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      toast.error('Please sign in to select seats')
      router.push('/auth/signin')
      return
    }

    const isSelected = selectedSeats.some(s => s.seat_number === seat.seat_number)

    if (isSelected) {
      removeSeat(seat.seat_number)
    } else {
      if (selectedSeats.length >= 6) {
        toast.warning('Maximum 6 seats can be selected')
        return
      }
      addSeat(seat)
    }
  }

  const handleLockSeats = async () => {
    if (selectedSeats.length === 0) {
      toast.error('Please select at least one seat')
      return
    }

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      toast.error('Please sign in to continue')
      router.push('/auth/signin')
      return
    }

    setLockingSeats(true)

    try {
      const lockUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString()

      // Lock all selected seats
      for (const seat of selectedSeats) {
        const { error } = await supabase
          .from('seat_map')
          .update({
            status: 'locked',
            locked_by: user.id,
            locked_until: lockUntil,
          })
          .eq('id', seat.id)
          .eq('status', 'available')

        if (error) {
          toast.error(`Failed to lock seat ${seat.seat_number}. It may have been taken.`)
          clearSeats()
          await fetchData()
          setLockingSeats(false)
          return
        }
      }

      setLockExpiry(new Date(lockUntil))
      toast.success(`${selectedSeats.length} seat(s) locked for 5 minutes!`)

      // Create booking
      const bookingRef = 'GB' + Math.random().toString(36).substring(2, 8).toUpperCase()
      const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
          user_id: user.id,
          schedule_id: scheduleId,
          seats: selectedSeats.map(s => s.seat_number),
          total_price: (schedule?.ticket_price || 0) * selectedSeats.length,
          status: 'pending',
          booking_reference: bookingRef,
        })
        .select()
        .single()

      if (bookingError) {
        toast.error('Failed to create booking')
        setLockingSeats(false)
        return
      }

      router.push(`/booking/${booking.id}`)
    } catch {
      toast.error('Something went wrong')
    }
    setLockingSeats(false)
  }

  const getSeatColor = (seat: SeatMap) => {
    const isSelected = selectedSeats.some(s => s.seat_number === seat.seat_number)
    if (isSelected) return 'seat-selected'
    switch (seat.status) {
      case 'booked': return 'seat-booked'
      case 'locked': return 'seat-locked'
      default: return 'seat-available'
    }
  }

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <Skeleton className="h-8 w-64 mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  if (!schedule) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Schedule Not Found</h2>
          <Button onClick={() => router.push('/')}>Go Home</Button>
        </div>
      </div>
    )
  }

  // Organize seats into rows of 4 (2+2 layout)
  const totalSeats = seats.length
  const rows = Math.ceil(totalSeats / 4)
  const seatGrid: (SeatMap | null)[][] = []
  for (let i = 0; i < rows; i++) {
    const row: (SeatMap | null)[] = []
    for (let j = 0; j < 4; j++) {
      const idx = i * 4 + j
      row.push(idx < totalSeats ? seats[idx] : null)
    }
    seatGrid.push(row)
  }

  return (
    <div className="min-h-screen bg-accent/30">
      {/* Header */}
      <div className="gradient-hero">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
                {schedule.bus?.operator_name}
                <Badge variant="secondary" className="text-xs">{schedule.bus?.type}</Badge>
              </h1>
              <div className="flex items-center gap-3 text-white/70 text-sm mt-1">
                <span>{schedule.bus?.name}</span>
                <span>•</span>
                <span>{schedule.bus?.bus_number}</span>
              </div>
            </div>
            <div className="flex items-center gap-4 text-white">
              <div className="text-center">
                <p className="text-lg font-bold">{formatTime(schedule.departure_time)}</p>
                <p className="text-xs text-white/60">{schedule.route?.origin}</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-px w-12 border-t-2 border-dashed border-white/30" />
                <span className="text-xs text-white/60">
                  {formatDuration(schedule.departure_time, schedule.arrival_time)}
                </span>
                <div className="h-px w-12 border-t-2 border-dashed border-white/30" />
              </div>
              <div className="text-center">
                <p className="text-lg font-bold">{formatTime(schedule.arrival_time)}</p>
                <p className="text-xs text-white/60">{schedule.route?.destination}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {/* Countdown Timer */}
        {lockExpiresAt && countdown > 0 && (
          <Card className="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 mb-6 animate-fade-in">
            <CardContent className="py-3 px-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <Timer className="w-5 h-5" />
                <span className="font-medium">Seats locked! Complete booking in:</span>
              </div>
              <span className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-400">
                {formatCountdown(countdown)}
              </span>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Seat Map */}
          <div className="lg:col-span-2">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BusIcon className="w-5 h-5 text-primary" />
                  Select Your Seats
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Legend */}
                <div className="flex flex-wrap items-center gap-4 mb-6 text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded seat-available" />
                    <span className="text-muted-foreground">Available</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded seat-selected" />
                    <span className="text-muted-foreground">Selected</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded seat-locked" />
                    <span className="text-muted-foreground">Locked</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded seat-booked" />
                    <span className="text-muted-foreground">Booked</span>
                  </div>
                </div>

                {/* Bus Shape */}
                <div className="bg-accent/50 rounded-2xl p-4 md:p-6 max-w-md mx-auto">
                  {/* Driver */}
                  <div className="flex justify-end mb-4">
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                      <span className="text-xs text-muted-foreground">🚌</span>
                    </div>
                  </div>

                  {/* Seats Grid */}
                  <div className="space-y-2">
                    {seatGrid.map((row, rowIdx) => (
                      <div key={rowIdx} className="flex items-center justify-center gap-2">
                        {/* Left pair */}
                        <div className="flex gap-1.5">
                          {row.slice(0, 2).map((seat, seatIdx) =>
                            seat ? (
                              <button
                                key={seat.id}
                                className={`seat w-10 h-10 rounded-lg flex items-center justify-center text-xs font-medium ${getSeatColor(seat)}`}
                                onClick={() => handleSeatClick(seat)}
                                disabled={seat.status === 'booked' || seat.status === 'locked'}
                                title={`${seat.seat_number} (${seat.seat_type})`}
                              >
                                {seat.seat_number.replace('S', '')}
                              </button>
                            ) : (
                              <div key={`empty-${rowIdx}-${seatIdx}`} className="w-10 h-10" />
                            )
                          )}
                        </div>

                        {/* Aisle */}
                        <div className="w-6" />

                        {/* Right pair */}
                        <div className="flex gap-1.5">
                          {row.slice(2, 4).map((seat, seatIdx) =>
                            seat ? (
                              <button
                                key={seat.id}
                                className={`seat w-10 h-10 rounded-lg flex items-center justify-center text-xs font-medium ${getSeatColor(seat)}`}
                                onClick={() => handleSeatClick(seat)}
                                disabled={seat.status === 'booked' || seat.status === 'locked'}
                                title={`${seat.seat_number} (${seat.seat_type})`}
                              >
                                {seat.seat_number.replace('S', '')}
                              </button>
                            ) : (
                              <div key={`empty-${rowIdx}-${seatIdx + 2}`} className="w-10 h-10" />
                            )
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
                  <Info className="w-3.5 h-3.5" />
                  <span>Click on a seat to select. You can select up to 6 seats.</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Booking Summary */}
          <div className="lg:col-span-1">
            <Card className="border-0 shadow-lg sticky top-20">
              <CardHeader>
                <CardTitle>Booking Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Route</span>
                  <span className="text-sm font-medium flex items-center gap-1">
                    {schedule.route?.origin}
                    <ArrowRight className="w-3 h-3" />
                    {schedule.route?.destination}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Date</span>
                  <span className="text-sm font-medium">
                    {new Date(schedule.travel_date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Bus</span>
                  <span className="text-sm font-medium">{schedule.bus?.operator_name}</span>
                </div>

                <Separator />

                <div>
                  <p className="text-sm font-medium mb-2">
                    Selected Seats ({selectedSeats.length})
                  </p>
                  {selectedSeats.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {selectedSeats.map((seat) => (
                        <Badge key={seat.seat_number} variant="secondary" className="text-sm">
                          {seat.seat_number} ({seat.seat_type})
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No seats selected</p>
                  )}
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Price per seat</span>
                    <span>{formatPrice(schedule.ticket_price || 0)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Seats</span>
                    <span>× {selectedSeats.length}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total</span>
                    <span className="text-primary">
                      {formatPrice((schedule.ticket_price || 0) * selectedSeats.length)}
                    </span>
                  </div>
                </div>

                <Button
                  className="w-full h-12 text-base font-semibold"
                  disabled={selectedSeats.length === 0 || lockingSeats}
                  onClick={handleLockSeats}
                  id="proceed-booking"
                >
                  {lockingSeats ? (
                    <>
                      <Clock className="w-4 h-4 animate-spin mr-2" />
                      Locking...
                    </>
                  ) : (
                    'Proceed to Booking'
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
