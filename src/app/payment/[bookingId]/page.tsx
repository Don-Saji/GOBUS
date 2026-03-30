'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useBookingStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  CreditCard,
  Shield,
  Check,
  Loader2,
  ArrowRight,
  AlertTriangle,
  Wallet,
} from 'lucide-react'
import { formatPrice, formatTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { Booking, Schedule } from '@/lib/types'

export default function PaymentPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = use(params)
  const router = useRouter()
  const { clearSeats, setLockExpiry } = useBookingStore()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [paymentStep, setPaymentStep] = useState<'idle' | 'processing' | 'success' | 'failed'>('idle')

  const supabase = createClient()

  useEffect(() => {
    const fetchData = async () => {
      const { data: bookingData } = await supabase
        .from('bookings')
        .select('*')
        .eq('id', bookingId)
        .single()

      if (bookingData) {
        setBooking(bookingData)

        const { data: scheduleData } = await supabase
          .from('schedules')
          .select('*, bus:buses(*), route:routes(*)')
          .eq('id', bookingData.schedule_id)
          .single()

        if (scheduleData) setSchedule(scheduleData)
      }
      setLoading(false)
    }

    fetchData()
  }, [bookingId, supabase])

  const handlePayment = async () => {
    if (!booking) return
    setProcessing(true)
    setPaymentStep('processing')

    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1500))

    setPaymentStep('success')

    // Update booking status
    await supabase
      .from('bookings')
      .update({ status: 'confirmed' })
      .eq('id', bookingId)

    // Update seat statuses to booked
    const seats = booking.seats as string[]
    for (const seatNumber of seats) {
      await supabase
        .from('seat_map')
        .update({
          status: 'booked',
          locked_by: null,
          locked_until: null,
        })
        .eq('schedule_id', booking.schedule_id)
        .eq('seat_number', seatNumber)
    }

    // Update available seats count
    await supabase
      .from('schedules')
      .update({
        available_seats: (schedule?.available_seats || 0) - seats.length,
      })
      .eq('id', booking.schedule_id)

    clearSeats()
    setLockExpiry(null)

    // Send confirmation email simulation
    try {
      await fetch('/api/email/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId }),
      })
    } catch (e) {
      console.error('Failed to send email:', e)
    }

    toast.success('Payment successful! Booking confirmed.')

    // Wait 1s then redirect
    setTimeout(() => {
      router.push(`/confirmation/${bookingId}`)
    }, 1500)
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
      <div className="gradient-hero">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6">
          <h1 className="text-xl md:text-2xl font-bold text-white">Payment</h1>
          <p className="text-white/60 text-sm mt-1">Complete your booking payment</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {/* Payment Processing Animation */}
        {paymentStep === 'processing' && (
          <Card className="border-0 shadow-xl mb-6 animate-fade-in">
            <CardContent className="py-16 text-center">
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6 animate-pulse-glow">
                <CreditCard className="w-10 h-10 text-primary" />
              </div>
              <h2 className="text-2xl font-bold mb-2">Processing Payment</h2>
              <p className="text-muted-foreground mb-6">Please wait while we process your payment...</p>
              <div className="flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Payment Success */}
        {paymentStep === 'success' && (
          <Card className="border-0 shadow-xl mb-6 animate-fade-in border-emerald-200 dark:border-emerald-900">
            <CardContent className="py-16 text-center">
              <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-6">
                <Check className="w-10 h-10 text-emerald-600" />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-emerald-600">Payment Successful!</h2>
              <p className="text-muted-foreground mb-2">Your booking has been confirmed.</p>
              <p className="text-sm text-muted-foreground">Redirecting to confirmation page...</p>
            </CardContent>
          </Card>
        )}

        {/* Payment Failed */}
        {paymentStep === 'failed' && (
          <Card className="border-0 shadow-xl mb-6 animate-fade-in border-red-200 dark:border-red-900">
            <CardContent className="py-16 text-center">
              <div className="w-20 h-20 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-6">
                <AlertTriangle className="w-10 h-10 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-red-600">Payment Failed</h2>
              <p className="text-muted-foreground mb-6">
                We couldn&apos;t process your payment. Your seats have been released.
              </p>
              <Button onClick={() => router.push('/')}>Try Again</Button>
            </CardContent>
          </Card>
        )}

        {/* Payment Form */}
        {paymentStep === 'idle' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Order Summary */}
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-base">Order Summary</CardTitle>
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
                  <span className="font-medium">{formatTime(schedule.departure_time)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Seats</span>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {(booking.seats as string[]).map((s) => (
                      <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                    ))}
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Passengers</span>
                  <span className="font-medium">{(booking.seats as string[]).length}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-bold text-xl">
                  <span>Total</span>
                  <span className="text-primary">{formatPrice(booking.total_price)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Payment Method */}
            <div className="space-y-4">
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-primary" />
                    Payment Method
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="border-2 border-primary rounded-xl p-4 bg-primary/5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <CreditCard className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">Simulated Payment</p>
                        <p className="text-xs text-muted-foreground">Demo mode - No real charge</p>
                      </div>
                      <Check className="w-5 h-5 text-primary ml-auto" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Shield className="w-4 h-4 text-emerald-500" />
                    <span>Your payment information is secure & encrypted</span>
                  </div>
                </CardContent>
              </Card>

              <Button
                size="lg"
                className="w-full h-14 text-lg font-bold animate-pulse-glow"
                onClick={handlePayment}
                disabled={processing}
                id="pay-now"
              >
                Pay {formatPrice(booking.total_price)}
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                By clicking Pay, you agree to our Terms of Service and Privacy Policy
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
