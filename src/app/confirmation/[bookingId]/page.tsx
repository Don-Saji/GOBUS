'use client'

import { useState, useEffect, useRef, use } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Check,
  Download,
  Home,
  Loader2,
  ArrowRight,
  AlertTriangle,
  Bus,
  MapPin,
  Calendar,
  Clock,
  Users,
  Ticket,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { formatPrice, formatTime, formatDuration } from '@/lib/utils'
import type { Booking, Schedule, PassengerDetail } from '@/lib/types'

export default function ConfirmationPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = use(params)
  const router = useRouter()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [loading, setLoading] = useState(true)
  const ticketRef = useRef<HTMLDivElement>(null)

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

  const handleDownloadTicket = async () => {
    if (!booking || !schedule) return

    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF()

    // Header
    doc.setFillColor(220, 53, 69)
    doc.rect(0, 0, 210, 40, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(24)
    doc.text('GOBUS', 20, 25)
    doc.setFontSize(10)
    doc.text('Bus Ticket', 20, 33)

    // Booking Reference
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(12)
    doc.text(`Booking Reference: ${booking.booking_reference}`, 20, 55)
    doc.setFontSize(10)
    doc.text(`Status: ${booking.status.toUpperCase()}`, 20, 63)

    // Route
    doc.setFontSize(14)
    doc.text(`${schedule.route?.origin} → ${schedule.route?.destination}`, 20, 80)
    doc.setFontSize(10)
    doc.text(`Date: ${new Date(schedule.travel_date).toLocaleDateString('en-IN', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
    })}`, 20, 90)
    doc.text(`Departure: ${formatTime(schedule.departure_time)}`, 20, 98)
    doc.text(`Arrival: ${formatTime(schedule.arrival_time)}`, 20, 106)
    doc.text(`Duration: ${formatDuration(schedule.departure_time, schedule.arrival_time)}`, 20, 114)

    // Bus Info
    doc.text(`Bus: ${schedule.bus?.operator_name} - ${schedule.bus?.name}`, 20, 128)
    doc.text(`Bus No: ${schedule.bus?.bus_number}`, 20, 136)
    doc.text(`Type: ${schedule.bus?.type}`, 20, 144)

    // Seats
    doc.text(`Seats: ${(booking.seats as string[]).join(', ')}`, 20, 158)
    doc.text(`Total: ${formatPrice(booking.total_price)}`, 20, 166)

    // Passengers
    doc.setFontSize(12)
    doc.text('Passengers:', 20, 182)
    doc.setFontSize(10)
    const passengers = booking.passenger_details as PassengerDetail[]
    passengers.forEach((p, i) => {
      doc.text(`${i + 1}. ${p.name} (${p.age}, ${p.gender}) - Seat ${p.seat_number}`, 25, 192 + i * 8)
    })

    // QR Code
    const qrCanvas = document.querySelector('#qr-code canvas') as HTMLCanvasElement
    if (qrCanvas) {
      const qrDataUrl = qrCanvas.toDataURL('image/png')
      doc.addImage(qrDataUrl, 'PNG', 140, 50, 50, 50)
    }

    // Footer
    const footerY = 280
    doc.setFontSize(8)
    doc.setTextColor(128, 128, 128)
    doc.text('This is a computer-generated ticket. Please carry a valid ID proof.', 20, footerY)
    doc.text('For support: support@gobus.in | +91 1800-123-4567', 20, footerY + 6)

    doc.save(`GOBUS-Ticket-${booking.booking_reference}.pdf`)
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

  const passengers = booking.passenger_details as PassengerDetail[]

  return (
    <div className="min-h-screen bg-accent/30 py-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        {/* Success Message */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-4">
            <Check className="w-10 h-10 text-emerald-600" />
          </div>
          <h1 className="text-3xl font-bold mb-2">Booking Confirmed!</h1>
          <p className="text-muted-foreground">
            Your tickets have been booked successfully
          </p>
        </div>

        {/* Ticket Card */}
        <Card ref={ticketRef} className="border-0 shadow-2xl overflow-hidden animate-fade-in" style={{ animationDelay: '200ms' }}>
          {/* Ticket Header */}
          <div className="gradient-primary px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bus className="w-6 h-6 text-white" />
              <span className="text-lg font-bold text-white">GOBUS</span>
            </div>
            <div className="text-right">
              <p className="text-xs text-white/70">Booking Reference</p>
              <p className="text-xl font-bold font-mono text-white tracking-wider">
                {booking.booking_reference}
              </p>
            </div>
          </div>

          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-[1fr,auto] gap-6">
              {/* Left - Details */}
              <div className="space-y-6">
                {/* Route & Time */}
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-2xl font-bold">{formatTime(schedule.departure_time)}</p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {schedule.route?.origin}
                    </p>
                  </div>
                  <div className="flex-1 flex items-center gap-2">
                    <div className="h-px flex-1 border-t-2 border-dashed border-muted" />
                    <div className="text-center">
                      <Bus className="w-4 h-4 text-primary mx-auto mb-1" />
                      <span className="text-xs text-muted-foreground">
                        {formatDuration(schedule.departure_time, schedule.arrival_time)}
                      </span>
                    </div>
                    <div className="h-px flex-1 border-t-2 border-dashed border-muted" />
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold">{formatTime(schedule.arrival_time)}</p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1 justify-end">
                      <MapPin className="w-3.5 h-3.5" />
                      {schedule.route?.destination}
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Trip Info Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-primary mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Date</p>
                      <p className="font-medium text-sm">
                        {new Date(schedule.travel_date).toLocaleDateString('en-IN', {
                          weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Bus className="w-4 h-4 text-primary mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Bus</p>
                      <p className="font-medium text-sm">{schedule.bus?.operator_name}</p>
                      <p className="text-xs text-muted-foreground">{schedule.bus?.bus_number}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Ticket className="w-4 h-4 text-primary mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Seats</p>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {(booking.seats as string[]).map((s) => (
                          <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Users className="w-4 h-4 text-primary mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Status</p>
                      <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 mt-0.5">
                        {booking.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Passengers */}
                <div>
                  <h3 className="font-semibold text-sm mb-3">Passengers</h3>
                  <div className="space-y-2">
                    {passengers.map((p, i) => (
                      <div key={i} className="flex items-center justify-between text-sm bg-accent rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                            {i + 1}
                          </span>
                          <span className="font-medium">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-3 text-muted-foreground text-xs">
                          <span>{p.age}y, {p.gender}</span>
                          <Badge variant="outline" className="text-xs">{p.seat_number}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Price */}
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold">Total Amount</span>
                  <span className="text-2xl font-bold text-primary">
                    {formatPrice(booking.total_price)}
                  </span>
                </div>
              </div>

              {/* Right - QR Code */}
              <div className="flex flex-col items-center justify-center" id="qr-code">
                <QRCodeSVG
                  value={booking.booking_reference}
                  size={140}
                  level="H"
                  includeMargin
                />
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  Scan QR code for<br />booking details
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3 mt-6 animate-fade-in" style={{ animationDelay: '400ms' }}>
          <Button
            size="lg"
            className="flex-1"
            onClick={handleDownloadTicket}
            id="download-ticket"
          >
            <Download className="w-4 h-4 mr-2" />
            Download Ticket (PDF)
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="flex-1"
            onClick={() => router.push('/dashboard')}
          >
            <Ticket className="w-4 h-4 mr-2" />
            View My Bookings
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => router.push('/')}
          >
            <Home className="w-4 h-4 mr-2" />
            Home
          </Button>
        </div>
      </div>
    </div>
  )
}
