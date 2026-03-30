import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// POST /api/seats/lock - Lock seats for a user
export async function POST(request: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { schedule_id, seat_numbers } = await request.json()

  if (!schedule_id || !seat_numbers || !Array.isArray(seat_numbers) || seat_numbers.length === 0) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  if (seat_numbers.length > 6) {
    return NextResponse.json({ error: 'Maximum 6 seats allowed' }, { status: 400 })
  }

  const lockUntil = new Date(Date.now() + 5 * 60 * 1000).toISOString()

  // Check all seats are available first
  const { data: seats, error: checkError } = await supabase
    .from('seat_map')
    .select('*')
    .eq('schedule_id', schedule_id)
    .in('seat_number', seat_numbers)

  if (checkError) {
    return NextResponse.json({ error: checkError.message }, { status: 500 })
  }

  const unavailable = seats?.filter(s => s.status !== 'available') || []
  if (unavailable.length > 0) {
    return NextResponse.json({
      error: `Seats ${unavailable.map(s => s.seat_number).join(', ')} are not available`,
      unavailable: unavailable.map(s => s.seat_number),
    }, { status: 409 })
  }

  // Lock all seats
  const { error: lockError } = await supabase
    .from('seat_map')
    .update({
      status: 'locked',
      locked_by: user.id,
      locked_until: lockUntil,
    })
    .eq('schedule_id', schedule_id)
    .in('seat_number', seat_numbers)
    .eq('status', 'available')

  if (lockError) {
    return NextResponse.json({ error: lockError.message }, { status: 500 })
  }

  return NextResponse.json({
    success: true,
    locked_until: lockUntil,
    seat_numbers,
  })
}

// DELETE /api/seats/lock - Release seat locks
export async function DELETE(request: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { schedule_id, seat_numbers } = await request.json()

  await supabase
    .from('seat_map')
    .update({
      status: 'available',
      locked_by: null,
      locked_until: null,
    })
    .eq('schedule_id', schedule_id)
    .in('seat_number', seat_numbers)
    .eq('locked_by', user.id)

  return NextResponse.json({ success: true })
}
