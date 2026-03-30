'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useBookingStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  User,
  ArrowRight,
  Loader2,
  AlertTriangle,
  Timer,
} from 'lucide-react'
import { formatPrice, formatTime, formatDuration } from '@/lib/utils'
import { toast } from 'sonner'
import type { Booking, Schedule, PassengerDetail } from '@/lib/types'

export default function BookingPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = use(params)
  const router = useRouter()
  const { lockExpiresAt } = useBookingStore()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [passengers, setPassengers] = useState<PassengerDetail[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [countdown, setCountdown] = useState(0)

  const supabase = createClient()

  useEffect(() => {
    const fetchBooking = async () => {
      const { data: bookingData } = await supabase
        .from('bookings')
        .select('*')
        .eq('id', bookingId)
        .single()

      if (!bookingData) {
        setLoading(false)
        return
      }

      setBooking(bookingData)

      // Initialize passengers
      const seats = bookingData.seats as string[]
      const existingPassengers = bookingData.passenger_details as PassengerDetail[]
      if (existingPassengers && existingPassengers.length > 0) {
        setPassengers(existingPassengers)
      } else {
        setPassengers(seats.map((seat: string) => ({
          name: '',
          age: 0,
          gender: 'male' as const,
          seat_number: seat,
        })))
      }

      // Fetch schedule
      const { data: scheduleData } = await supabase
        .from('schedules')
        .select('*, bus:buses(*), route:routes(*)')
        .eq('id', bookingData.schedule_id)
        .single()

      if (scheduleData) setSchedule(scheduleData)
      setLoading(false)
    }

    fetchBooking()
  }, [bookingId, supabase])

  // Countdown timer
  useEffect(() => {
    if (!lockExpiresAt) return

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((lockExpiresAt.getTime() - Date.now()) / 1000))
      setCountdown(remaining)

      if (remaining <= 0) {
        toast.warning('Seat lock expired!')
        router.push('/')
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [lockExpiresAt, router])

  const updatePassenger = (index: number, field: keyof PassengerDetail, value: string | number) => {
    setPassengers(prev => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validate
    for (const p of passengers) {
      if (!p.name || p.age <= 0 || !p.gender) {
        toast.error('Please fill in all passenger details')
        return
      }
      if (p.age < 1 || p.age > 120) {
        toast.error('Please enter a valid age')
        return
      }
    }

    setSaving(true)

    // Update booking with passenger details
    const { error } = await supabase
      .from('bookings')
      .update({
        passenger_details: passengers,
      })
      .eq('id', bookingId)

    if (error) {
      toast.error('Failed to save passenger details')
      setSaving(false)
      return
    }

    // Insert into passengers table
    for (const p of passengers) {
      await supabase.from('passengers').insert({
        booking_id: bookingId,
        name: p.name,
        age: p.age,
        gender: p.gender,
        seat_number: p.seat_number,
      })
    }

    router.push(`/payment/${bookingId}`)
  }

  const formatCountdown2 = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!booking || !schedule) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Booking Not Found</h2>
          <Button onClick={() => router.push('/')}>Go Home</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-accent/30">
      {/* Header */}
      <div className="gradient-hero">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
          <h1 className="text-xl md:text-2xl font-bold text-white">Passenger Details</h1>
          <p className="text-white/60 text-sm mt-1">
            Fill in the details for each passenger
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        {/* Timer */}
        {lockExpiresAt && countdown > 0 && (
          <Card className="border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 mb-6">
            <CardContent className="py-3 px-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                <Timer className="w-5 h-5" />
                <span className="font-medium">Complete booking in:</span>
              </div>
              <span className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-400">
                {formatCountdown2(countdown)}
              </span>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Form */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit}>
              <div className="space-y-4">
                {passengers.map((passenger, index) => (
                  <Card key={passenger.seat_number} className="border-0 shadow-md animate-fade-in" style={{ animationDelay: `${index * 100}ms` }}>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <User className="w-4 h-4 text-primary" />
                        Passenger {index + 1}
                        <Badge variant="secondary" className="text-xs ml-auto">
                          Seat {passenger.seat_number}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor={`name-${index}`}>Full Name</Label>
                          <Input
                            id={`name-${index}`}
                            placeholder="Enter name"
                            value={passenger.name}
                            onChange={(e) => updatePassenger(index, 'name', e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`age-${index}`}>Age</Label>
                          <Input
                            id={`age-${index}`}
                            type="number"
                            placeholder="Age"
                            min={1}
                            max={120}
                            value={passenger.age || ''}
                            onChange={(e) => updatePassenger(index, 'age', parseInt(e.target.value) || 0)}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`gender-${index}`}>Gender</Label>
                          <Select
                            value={passenger.gender}
                            onValueChange={(v) => updatePassenger(index, 'gender', v || 'other')}
                          >
                            <SelectTrigger id={`gender-${index}`}>
                              <SelectValue placeholder="Select" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="mt-6 flex justify-end">
                <Button
                  type="submit"
                  size="lg"
                  className="px-8"
                  disabled={saving}
                  id="proceed-payment"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : null}
                  Proceed to Payment
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </form>
          </div>

          {/* Summary */}
          <Card className="border-0 shadow-lg h-fit sticky top-20">
            <CardHeader>
              <CardTitle className="text-base">Trip Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Bus</span>
                <span className="font-medium">{schedule.bus?.operator_name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Route</span>
                <span className="font-medium flex items-center gap-1">
                  {schedule.route?.origin} <ArrowRight className="w-3 h-3" /> {schedule.route?.destination}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Date</span>
                <span className="font-medium">
                  {new Date(schedule.travel_date).toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric'
                  })}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Time</span>
                <span className="font-medium">
                  {formatTime(schedule.departure_time)} - {formatTime(schedule.arrival_time)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-medium">{formatDuration(schedule.departure_time, schedule.arrival_time)}</span>
              </div>

              <Separator />

              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Seats</span>
                <div className="flex flex-wrap gap-1 justify-end">
                  {(booking.seats as string[]).map((seat) => (
                    <Badge key={seat} variant="secondary" className="text-xs">{seat}</Badge>
                  ))}
                </div>
              </div>

              <Separator />

              <div className="flex justify-between font-bold text-lg">
                <span>Total</span>
                <span className="text-primary">{formatPrice(booking.total_price)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
