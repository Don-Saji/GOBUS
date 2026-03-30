'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Bus,
  Plus,
  Pencil,
  Trash2,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { getBusTypeColor } from '@/lib/utils'
import type { Bus as BusType } from '@/lib/types'

export default function AdminBusesPage() {
  const [buses, setBuses] = useState<BusType[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingBus, setEditingBus] = useState<BusType | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    bus_number: '',
    type: 'AC' as string,
    total_seats: 40,
    amenities: '',
    operator_name: '',
  })

  const supabase = createClient()

  const fetchBuses = async () => {
    const { data } = await supabase.from('buses').select('*').order('created_at', { ascending: false })
    if (data) setBuses(data)
    setLoading(false)
  }

  useEffect(() => { fetchBuses() }, [])

  const resetForm = () => {
    setFormData({
      name: '',
      bus_number: '',
      type: 'AC',
      total_seats: 40,
      amenities: '',
      operator_name: '',
    })
    setEditingBus(null)
  }

  const openEdit = (bus: BusType) => {
    setEditingBus(bus)
    setFormData({
      name: bus.name,
      bus_number: bus.bus_number,
      type: bus.type,
      total_seats: bus.total_seats,
      amenities: (bus.amenities || []).join(', '),
      operator_name: bus.operator_name,
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!formData.name || !formData.bus_number || !formData.operator_name) {
      toast.error('Please fill in all required fields')
      return
    }

    setSaving(true)
    const amenitiesArray = formData.amenities.split(',').map(a => a.trim()).filter(Boolean)

    if (editingBus) {
      const { error } = await supabase
        .from('buses')
        .update({
          name: formData.name,
          bus_number: formData.bus_number,
          type: formData.type,
          total_seats: formData.total_seats,
          amenities: amenitiesArray,
          operator_name: formData.operator_name,
        })
        .eq('id', editingBus.id)

      if (error) toast.error(error.message)
      else toast.success('Bus updated')
    } else {
      const { error } = await supabase
        .from('buses')
        .insert({
          name: formData.name,
          bus_number: formData.bus_number,
          type: formData.type,
          total_seats: formData.total_seats,
          amenities: amenitiesArray,
          operator_name: formData.operator_name,
        })

      if (error) toast.error(error.message)
      else toast.success('Bus added')
    }

    setSaving(false)
    setDialogOpen(false)
    resetForm()
    fetchBuses()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this bus?')) return
    const { error } = await supabase.from('buses').delete().eq('id', id)
    if (error) toast.error(error.message)
    else {
      toast.success('Bus deleted')
      fetchBuses()
    }
  }

  return (
    <div className="min-h-screen bg-accent/30">
      <div className="gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex items-center justify-between">
            <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
              <Bus className="w-6 h-6" /> Bus Management
            </h1>
            <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm() }}>
              <DialogTrigger className={buttonVariants({ variant: "secondary" })} id="add-bus">
                <Plus className="w-4 h-4 mr-1" /> Add Bus
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editingBus ? 'Edit Bus' : 'Add New Bus'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Bus Name</Label>
                      <Input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder="Volvo Multi-Axle" />
                    </div>
                    <div className="space-y-2">
                      <Label>Bus Number</Label>
                      <Input value={formData.bus_number} onChange={e => setFormData({ ...formData, bus_number: e.target.value })} placeholder="KA-01-AB-1234" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Type</Label>
                      <Select value={formData.type} onValueChange={v => setFormData({ ...formData, type: v || 'AC' })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AC">AC</SelectItem>
                          <SelectItem value="non-AC">Non-AC</SelectItem>
                          <SelectItem value="sleeper">Sleeper</SelectItem>
                          <SelectItem value="seater">Seater</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Total Seats</Label>
                      <Input type="number" value={formData.total_seats} onChange={e => setFormData({ ...formData, total_seats: parseInt(e.target.value) || 0 })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Operator Name</Label>
                    <Input value={formData.operator_name} onChange={e => setFormData({ ...formData, operator_name: e.target.value })} placeholder="VRL Travels" />
                  </div>
                  <div className="space-y-2">
                    <Label>Amenities (comma-separated)</Label>
                    <Input value={formData.amenities} onChange={e => setFormData({ ...formData, amenities: e.target.value })} placeholder="WiFi, Charging Point, Blanket" />
                  </div>
                  <Button className="w-full" onClick={handleSave} disabled={saving}>
                    {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    {editingBus ? 'Update Bus' : 'Add Bus'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Card className="border-0 shadow-lg">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bus</TableHead>
                  <TableHead>Number</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Seats</TableHead>
                  <TableHead>Operator</TableHead>
                  <TableHead>Amenities</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : buses.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No buses found</TableCell></TableRow>
                ) : buses.map(bus => (
                  <TableRow key={bus.id}>
                    <TableCell className="font-medium">{bus.name}</TableCell>
                    <TableCell className="font-mono text-sm">{bus.bus_number}</TableCell>
                    <TableCell><Badge variant="outline" className={getBusTypeColor(bus.type)}>{bus.type}</Badge></TableCell>
                    <TableCell>{bus.total_seats}</TableCell>
                    <TableCell>{bus.operator_name}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {(bus.amenities || []).slice(0, 2).map(a => (
                          <Badge key={a} variant="secondary" className="text-xs">{a}</Badge>
                        ))}
                        {(bus.amenities || []).length > 2 && (
                          <span className="text-xs text-muted-foreground">+{(bus.amenities || []).length - 2}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(bus)}><Pencil className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(bus.id)}><Trash2 className="w-4 h-4" /></Button>
                      </div>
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
