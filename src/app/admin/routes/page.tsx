'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Route, Plus, Pencil, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { formatPrice } from '@/lib/utils'
import type { Route as RouteType } from '@/lib/types'

export default function AdminRoutesPage() {
  const [routes, setRoutes] = useState<RouteType[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingRoute, setEditingRoute] = useState<RouteType | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    origin: '', destination: '', distance_km: 0, base_price: 0,
  })

  const supabase = createClient()

  const fetchRoutes = async () => {
    const { data } = await supabase.from('routes').select('*').order('origin')
    if (data) setRoutes(data)
    setLoading(false)
  }

  useEffect(() => { fetchRoutes() }, [])

  const resetForm = () => {
    setFormData({ origin: '', destination: '', distance_km: 0, base_price: 0 })
    setEditingRoute(null)
  }

  const openEdit = (route: RouteType) => {
    setEditingRoute(route)
    setFormData({
      origin: route.origin, destination: route.destination,
      distance_km: route.distance_km, base_price: route.base_price,
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!formData.origin || !formData.destination) {
      toast.error('Please fill in all fields')
      return
    }
    setSaving(true)

    if (editingRoute) {
      const { error } = await supabase.from('routes').update(formData).eq('id', editingRoute.id)
      if (error) toast.error(error.message)
      else toast.success('Route updated')
    } else {
      const { error } = await supabase.from('routes').insert(formData)
      if (error) toast.error(error.message)
      else toast.success('Route added')
    }

    setSaving(false)
    setDialogOpen(false)
    resetForm()
    fetchRoutes()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this route?')) return
    const { error } = await supabase.from('routes').delete().eq('id', id)
    if (error) toast.error(error.message)
    else { toast.success('Route deleted'); fetchRoutes() }
  }

  return (
    <div className="min-h-screen bg-accent/30">
      <div className="gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="flex items-center justify-between">
            <h1 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
              <Route className="w-6 h-6" /> Route Management
            </h1>
            <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm() }}>
              <DialogTrigger className={buttonVariants({ variant: "secondary" })} id="add-route"><Plus className="w-4 h-4 mr-1" /> Add Route</DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{editingRoute ? 'Edit Route' : 'Add Route'}</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Origin</Label>
                      <Input value={formData.origin} onChange={e => setFormData({ ...formData, origin: e.target.value })} placeholder="Bangalore" />
                    </div>
                    <div className="space-y-2">
                      <Label>Destination</Label>
                      <Input value={formData.destination} onChange={e => setFormData({ ...formData, destination: e.target.value })} placeholder="Chennai" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Distance (km)</Label>
                      <Input type="number" value={formData.distance_km} onChange={e => setFormData({ ...formData, distance_km: parseFloat(e.target.value) || 0 })} />
                    </div>
                    <div className="space-y-2">
                      <Label>Base Price (₹)</Label>
                      <Input type="number" value={formData.base_price} onChange={e => setFormData({ ...formData, base_price: parseFloat(e.target.value) || 0 })} />
                    </div>
                  </div>
                  <Button className="w-full" onClick={handleSave} disabled={saving}>
                    {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    {editingRoute ? 'Update' : 'Add'} Route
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
                  <TableHead>Origin</TableHead>
                  <TableHead>Destination</TableHead>
                  <TableHead>Distance</TableHead>
                  <TableHead>Base Price</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : routes.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No routes</TableCell></TableRow>
                ) : routes.map(route => (
                  <TableRow key={route.id}>
                    <TableCell className="font-medium">{route.origin}</TableCell>
                    <TableCell className="font-medium">{route.destination}</TableCell>
                    <TableCell>{route.distance_km} km</TableCell>
                    <TableCell className="font-semibold text-primary">{formatPrice(route.base_price)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(route)}><Pencil className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(route.id)}><Trash2 className="w-4 h-4" /></Button>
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
