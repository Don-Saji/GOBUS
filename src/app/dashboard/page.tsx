'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Ticket,
  ArrowRight,
  Calendar,
  Clock,
  Bus,
  Download,
  XCircle,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { formatPrice, formatTime, formatDate, getStatusColor } from '@/lib/utils'
import { toast } from 'sonner'
import type { Booking, Schedule } from '@/lib/types'

interface BookingWithSchedule extends Booking {
  schedule: Schedule
}

export default function DashboardPage() {
  const router = useRouter()
  const [bookings, setBookings] = useState<BookingWithSchedule[]>([])
  const [loading, setLoading] = useState(true)
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  const supabase = createClient()

  useEffect(() => {
    const fetchBookings = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/auth/signin')
        return
      }

      const { data } = await supabase
        .from('bookings')
        .select('*, schedule:schedules(*, bus:buses(*), route:routes(*))')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (data) setBookings(data as BookingWithSchedule[])
      setLoading(false)
    }

    fetchBookings()
  }, [supabase, router])

  const handleCancel = async (booking: BookingWithSchedule) => {
    // Check if >2hrs before departure
    const departure = new Date(booking.schedule.departure_time)
    const now = new Date()
    const hoursUntil = (departure.getTime() - now.getTime()) / (1000 * 60 * 60)

    if (hoursUntil < 2) {
      toast.error('Cannot cancel within 2 hours of departure')
      return
    }

    setCancellingId(booking.id)

    // Release seats
    const seats = booking.seats as string[]
    for (const seatNumber of seats) {
      await supabase
        .from('seat_map')
        .update({
          status: 'available',
          locked_by: null,
          locked_until: null,
        })
        .eq('schedule_id', booking.schedule_id)
        .eq('seat_number', seatNumber)
    }

    // Update booking status
    await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', booking.id)

    // Update available seats
    await supabase
      .from('schedules')
      .update({
        available_seats: booking.schedule.available_seats + seats.length,
      })
      .eq('id', booking.schedule_id)

    setBookings(prev =>
      prev.map(b => b.id === booking.id ? { ...b, status: 'cancelled' } : b)
    )
    setCancellingId(null)
    toast.success('Booking cancelled successfully')
    console.log('📧 EMAIL NOTIFICATION: Booking cancelled for', booking.booking_reference)
  }

  return (
    <div className="min-h-screen bg-accent/30">
      <div className="gradient-hero">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
          <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-3">
            <Ticket className="w-7 h-7" />
            My Bookings
          </h1>
          <p className="text-white/60 text-sm mt-1">View and manage your trip bookings</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <Card key={i} className="border-0 shadow-md">
                <CardContent className="p-6">
                  <div className="flex justify-between">
                    <div className="space-y-3 flex-1">
                      <Skeleton className="h-5 w-48" />
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                    <div className="space-y-3">
                      <Skeleton className="h-6 w-24" />
                      <Skeleton className="h-8 w-32" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="text-center py-20">
            <Ticket className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">No Bookings Yet</h2>
            <p className="text-muted-foreground mb-6">
              You haven&apos;t booked any trips yet.
            </p>
            <Button onClick={() => router.push('/')}>Book Your First Trip</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking, index) => (
              <Card
                key={booking.id}
                className="border-0 shadow-md hover:shadow-lg transition-all animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <CardContent className="p-5 md:p-6">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    {/* Left */}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-mono text-sm font-bold text-primary">
                          {booking.booking_reference}
                        </span>
                        <Badge
                          variant="outline"
                          className={getStatusColor(booking.status)}
                        >
                          {booking.status}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-3 mb-2">
                        <span className="font-semibold text-lg">
                          {booking.schedule?.route?.origin}
                        </span>
                        <ArrowRight className="w-4 h-4 text-muted-foreground" />
                        <span className="font-semibold text-lg">
                          {booking.schedule?.route?.destination}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(booking.schedule?.travel_date || '')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTime(booking.schedule?.departure_time || '')}
                        </span>
                        <span className="flex items-center gap-1">
                          <Bus className="w-3.5 h-3.5" />
                          {booking.schedule?.bus?.operator_name}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1 mt-2">
                        {(booking.seats as string[]).map(s => (
                          <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                        ))}
                      </div>
                    </div>

                    {/* Right */}
                    <div className="flex flex-col items-end gap-2">
                      <p className="text-xl font-bold text-primary">
                        {formatPrice(booking.total_price)}
                      </p>

                      <div className="flex items-center gap-2">
                        {booking.status === 'confirmed' && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => router.push(`/confirmation/${booking.id}`)}
                            >
                              <Download className="w-3.5 h-3.5 mr-1" />
                              Ticket
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleCancel(booking)}
                              disabled={cancellingId === booking.id}
                            >
                              {cancellingId === booking.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 mr-1" />
                              )}
                              Cancel
                            </Button>
                          </>
                        )}
                        {booking.status === 'pending' && (
                          <Button
                            size="sm"
                            onClick={() => router.push(`/payment/${booking.id}`)}
                          >
                            Complete Payment
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
