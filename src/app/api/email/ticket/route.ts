import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function POST(request: Request) {
  try {
    const { bookingId } = await request.json()
    if (!bookingId) {
      return NextResponse.json({ error: 'Missing bookingId' }, { status: 400 })
    }

    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll() },
          setAll() {},
        },
      }
    )

    // Fetch booking details including schedule, bus, routes, passengers
    const { data: booking } = await supabase
      .from('bookings')
      .select(`
        *,
        schedule:schedules (
          *,
          bus:buses (*),
          route:routes (*)
        ),
        passengers (*)
      `)
      .eq('id', bookingId)
      .single()

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    // Need user email
    const { data: { user } } = await supabase.auth.getUser()
    const email = user?.email || 'user@example.com'

    // Formatted details
    const schedule = booking.schedule as Record<string, any>
    const route = schedule?.route as Record<string, any>
    const bus = schedule?.bus as Record<string, any>
    const passengersArr = booking.passengers as Record<string, any>[] || []
    
    const journeyDetails = `${route?.origin || 'Unknown'} to ${route?.destination || 'Unknown'}`
    const dateFormatted = schedule?.travel_date ? new Date(schedule.travel_date).toLocaleDateString() : 'Unknown Date'
    const passengerNames = passengersArr.map((p: any) => p.name).join(', ')

    console.log('\n\n======================================================')
    console.log('📧 MOCK EMAIL NOTIFICATION SYSTEM [GOBUS]')
    console.log('======================================================')
    console.log(`To: ${email}`)
    console.log(`Subject: Your GOBUS Ticket Confirmation - ${booking.booking_reference}`)
    console.log('------------------------------------------------------')
    console.log(`Hi there,`)
    console.log(`Your payment of ₹${booking.total_price} was successful!`)
    console.log(``)
    console.log(`🚌 JOURNEY DETAILS:`)
    console.log(`  Route: ${journeyDetails}`)
    console.log(`  Bus: ${bus?.operator_name || ''} - ${bus?.name || ''}`)
    console.log(`  Date: ${dateFormatted}`)
    console.log(``)
    console.log(`👥 PASSENGER INFO:`)
    console.log(`  Names: ${passengerNames || 'Passenger info not found'}`)
    console.log(`  Seats: ${(booking.seats as string[]).join(', ')}`)
    console.log(``)
    console.log(`🎫 TICKET DETAILS:`)
    console.log(`  Booking ID (QR Hash): ${booking.booking_reference}`)
    console.log(`  (Note: Your QR code is attached to your ticket PDF)`)
    console.log(`======================================================\n\n`)

    return NextResponse.json({ success: true, message: 'Email logic simulated successfully' })
  } catch (error: any) {
    console.error('Email API Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
