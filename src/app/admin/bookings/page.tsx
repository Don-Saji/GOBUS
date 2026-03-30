'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Ticket, ArrowRight, Loader2, XCircle, Search } from 'lucide-react'
import { toast } from 'sonner'
import { formatPrice, formatDate, formatTime, getStatusColor } from '@/lib/utils'
import type { Booking } from '@/lib/types'

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const supabase = createClient()

  const fetchBookings = async () => {
    let query = supabase
      .from('bookings')
      .select('*, schedule:schedules(*, bus:buses(*), route:routes(*))')
      .order('created_at', { ascending: false })

    if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter)
    }

    const { data } = await query
    if (data) setBookings(data)
    setLoading(false)
  }

  useEffect(() => { fetchBookings() }, [statusFilter])

  const handleCancel = async (booking: Booking) => {
    if (!confirm('Cancel this booking?')) return

    const seats = booking.seats as string[]
    for (const seatNumber of seats) {
      await supabase
        .from('seat_map')
        .update({ status: 'available', locked_by: null, locked_until: null })
        .eq('schedule_id', booking.schedule_id)
        .eq('seat_number', seatNumber)
    }

    await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', booking.id)
    toast.success('Booking cancelled')
    fetchBookings()
  }

  const filtered = bookings.filter(b => {
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return (
      b.booking_reference.toLowerCase().includes(q) ||
      b.schedule?.route?.origin?.toLowerCase().includes(q) ||
      b.schedule?.route?.destination?.toLowerCase().includes(q)
    )
  })

  return (
    <div className="min-h-screen bg-accent/30">
      <div className="gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
            <Ticket className="w-6 h-6" /> All Bookings
          </h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by reference, city..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-10"
              id="search-bookings"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v || 'all')}>
            <SelectTrigger className="w-40" id="filter-status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Card className="border-0 shadow-lg">
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Route</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Seats</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No bookings found</TableCell></TableRow>
                ) : filtered.map(b => (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono font-bold text-primary text-sm">{b.booking_reference}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-1 text-sm">
                        {b.schedule?.route?.origin} <ArrowRight className="w-3 h-3" /> {b.schedule?.route?.destination}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{formatDate(b.schedule?.travel_date || '')}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(b.seats as string[]).map(s => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold">{formatPrice(b.total_price)}</TableCell>
                    <TableCell><Badge variant="outline" className={getStatusColor(b.status)}>{b.status}</Badge></TableCell>
                    <TableCell className="text-right">
                      {b.status === 'confirmed' && (
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleCancel(b)}>
                          <XCircle className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
