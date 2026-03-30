'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CalendarDays, Plus, Trash2, Loader2, ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { formatTime, formatDate, getStatusColor, formatPrice } from '@/lib/utils'
import type { Bus, Route, Schedule } from '@/lib/types'

export default function AdminSchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [buses, setBuses] = useState<Bus[]>([])
  const [routes, setRoutes] = useState<Route[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    bus_id: '', route_id: '', departure_time: '', arrival_time: '', travel_date: '', ticket_price: 0,
  })

  const supabase = createClient()

  const fetchAll = async () => {
    const [{ data: sData }, { data: bData }, { data: rData }] = await Promise.all([
      supabase.from('schedules').select('*, bus:buses(*), route:routes(*)').order('travel_date', { ascending: false }).limit(50),
      supabase.from('buses').select('*').order('name'),
      supabase.from('routes').select('*').order('origin'),
    ])
    if (sData) setSchedules(sData)
    if (bData) setBuses(bData)
    if (rData) setRoutes(rData)
    setLoading(false)
  }

  useEffect(() => { fetchAll() }, [])

  const handleSave = async () => {
    if (!formData.bus_id || !formData.route_id || !formData.travel_date || !formData.departure_time || !formData.arrival_time) {
      toast.error('Fill in all fields'); return
    }
    setSaving(true)
    const bus = buses.find(b => b.id === formData.bus_id)

    const { error } = await supabase.from('schedules').insert({
      bus_id: formData.bus_id,
      route_id: formData.route_id,
      departure_time: `${formData.travel_date}T${formData.departure_time}:00`,
      arrival_time: `${formData.travel_date}T${formData.arrival_time}:00`,
      travel_date: formData.travel_date,
      available_seats: bus?.total_seats || 40,
      status: 'active',
      ticket_price: formData.ticket_price,
    })

    if (error) toast.error(error.message)
    else {
      toast.success('Schedule created')

      // Create seat map for this schedule
      const { data: newSchedule } = await supabase
        .from('schedules')
        .select('id')
        .eq('bus_id', formData.bus_id)
        .eq('travel_date', formData.travel_date)
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      if (newSchedule && bus) {
        const seatInserts = Array.from({ length: bus.total_seats }, (_, i) => ({
          schedule_id: newSchedule.id,
          seat_number: `S${String(i + 1).padStart(2, '0')}`,
          seat_type: (i % 4 === 0 || i % 4 === 3) ? 'window' : 'aisle',
          status: 'available',
        }))
        await supabase.from('seat_map').insert(seatInserts)
      }
    }

    setSaving(false)
    setDialogOpen(false)
    setFormData({ bus_id: '', route_id: '', departure_time: '', arrival_time: '', travel_date: '', ticket_price: 0 })
    fetchAll()
  }

  const handleCancel = async (id: string) => {
    if (!confirm('Cancel this schedule?')) return
    await supabase.from('schedules').update({ status: 'cancelled' }).eq('id', id)
    toast.success('Schedule cancelled')
    fetchAll()
  }

  return (
    <div className="min-h-screen bg-accent/30">
      <div className="gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex items-center justify-between">
            <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
              <CalendarDays className="w-6 h-6" /> Schedule Management
            </h1>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger className={buttonVariants({ variant: "secondary" })} id="add-schedule"><Plus className="w-4 h-4 mr-1" /> Add Schedule</DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Create Schedule</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Bus</Label>
                    <Select value={formData.bus_id} onValueChange={v => setFormData({ ...formData, bus_id: v || '' })}>
                      <SelectTrigger><SelectValue placeholder="Select bus" /></SelectTrigger>
                      <SelectContent>
                        {buses.map(b => (<SelectItem key={b.id} value={b.id}>{b.name} ({b.bus_number})</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Route</Label>
                    <Select value={formData.route_id} onValueChange={v => setFormData({ ...formData, route_id: v || '', ticket_price: routes.find(r => r.id === v)?.base_price || 0 })}>
                      <SelectTrigger><SelectValue placeholder="Select route" /></SelectTrigger>
                      <SelectContent>
                        {routes.map(r => (<SelectItem key={r.id} value={r.id}>{r.origin} → {r.destination}</SelectItem>))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Final Ticket Price Override (₹)</Label>
                    <Input type="number" value={formData.ticket_price} onChange={e => setFormData({ ...formData, ticket_price: parseFloat(e.target.value) || 0 })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Travel Date</Label>
                    <Input type="date" value={formData.travel_date} onChange={e => setFormData({ ...formData, travel_date: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Departure Time</Label>
                      <Input type="time" value={formData.departure_time} onChange={e => setFormData({ ...formData, departure_time: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label>Arrival Time</Label>
                      <Input type="time" value={formData.arrival_time} onChange={e => setFormData({ ...formData, arrival_time: e.target.value })} />
                    </div>
                  </div>
                  <Button className="w-full" onClick={handleSave} disabled={saving}>
                    {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    Create Schedule
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Card className="border-0 shadow-lg">
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Route</TableHead>
                  <TableHead>Bus</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Departure</TableHead>
                  <TableHead>Arrival</TableHead>
                  <TableHead>Seats</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={9} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : schedules.length === 0 ? (
                  <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No schedules</TableCell></TableRow>
                ) : schedules.map(s => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-1">
                        {s.route?.origin} <ArrowRight className="w-3 h-3" /> {s.route?.destination}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{s.bus?.operator_name}<br /><span className="text-xs text-muted-foreground">{s.bus?.bus_number}</span></TableCell>
                    <TableCell>{formatDate(s.travel_date)}</TableCell>
                    <TableCell>{formatTime(s.departure_time)}</TableCell>
                    <TableCell>{formatTime(s.arrival_time)}</TableCell>
                    <TableCell><Badge variant={s.available_seats <= 5 ? 'destructive' : 'secondary'}>{s.available_seats}</Badge></TableCell>
                    <TableCell className="font-semibold text-primary">{formatPrice(s.ticket_price)}</TableCell>
                    <TableCell><Badge variant="outline" className={getStatusColor(s.status)}>{s.status}</Badge></TableCell>
                    <TableCell className="text-right">
                      {s.status === 'active' && (
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleCancel(s.id)}>
                          <Trash2 className="w-4 h-4" />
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
