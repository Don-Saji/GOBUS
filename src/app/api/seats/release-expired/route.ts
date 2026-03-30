import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

// POST /api/seats/release-expired - Auto-release expired seat locks
// This can be called by a cron job or Supabase Edge Function
export async function POST() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('seat_map')
    .update({
      status: 'available',
      locked_by: null,
      locked_until: null,
    })
    .eq('status', 'locked')
    .lt('locked_until', new Date().toISOString())
    .select()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Also cancel any pending bookings that have expired locks
  if (data && data.length > 0) {
    const scheduleIds = [...new Set(data.map(s => s.schedule_id))]
    
    for (const scheduleId of scheduleIds) {
      // Find pending bookings with these seats
      const { data: bookings } = await supabase
        .from('bookings')
        .select('*')
        .eq('schedule_id', scheduleId)
        .eq('status', 'pending')

      if (bookings) {
        for (const booking of bookings) {
          const bookingSeats = booking.seats as string[]
          const releasedSeats = data
            .filter(s => s.schedule_id === scheduleId)
            .map(s => s.seat_number)
          
          const overlap = bookingSeats.some(s => releasedSeats.includes(s))
          if (overlap) {
            await supabase
              .from('bookings')
              .update({ status: 'cancelled' })
              .eq('id', booking.id)
          }
        }
      }
    }
  }

  return NextResponse.json({
    success: true,
    released_count: data?.length || 0,
  })
}
