'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Bus,
  Clock,
  MapPin,
  ArrowRight,
  Wifi,
  BatteryCharging,
  Star,
  Filter,
  SortAsc,
  AlertCircle,
} from 'lucide-react'
import { formatPrice, formatTime, formatDuration, getBusTypeColor } from '@/lib/utils'
import type { Schedule } from '@/lib/types'

function SearchContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const from = searchParams.get('from') || ''
  const to = searchParams.get('to') || ''
  const date = searchParams.get('date') || ''
  const [schedules, setSchedules] = useState<Schedule[]>([])
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState<string>('departure')
  const [filterType, setFilterType] = useState<string>('all')

  const supabase = createClient()

  useEffect(() => {
    const fetchSchedules = async () => {
      if (!from || !to || !date) {
        setLoading(false)
        return
      }
      setLoading(true)

      const { data, error } = await supabase
        .from('schedules')
        .select(`
          *,
          bus:buses(*),
          route:routes(*)
        `)
        .eq('status', 'active')
        .eq('travel_date', date)
        .order('departure_time', { ascending: true })

      if (error) {
        console.error('Error fetching schedules:', error)
        setLoading(false)
        return
      }

      // Filter by route
      const filtered = (data || []).filter(
        (s: Schedule) =>
          s.route?.origin?.toLowerCase() === from.toLowerCase() &&
          s.route?.destination?.toLowerCase() === to.toLowerCase()
      )

      setSchedules(filtered)
      setLoading(false)
    }

    fetchSchedules()
  }, [from, to, date, supabase])

  // Apply filters and sorting
  const filteredSchedules = schedules
    .filter((s) => {
      if (filterType === 'all') return true
      return s.bus?.type === filterType
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'price':
          return (a.ticket_price || 0) - (b.ticket_price || 0)
        case 'departure':
          return new Date(a.departure_time).getTime() - new Date(b.departure_time).getTime()
        case 'duration':
          const durationA = new Date(a.arrival_time).getTime() - new Date(a.departure_time).getTime()
          const durationB = new Date(b.arrival_time).getTime() - new Date(b.departure_time).getTime()
          return durationA - durationB
        case 'seats':
          return (b.available_seats || 0) - (a.available_seats || 0)
        default:
          return 0
      }
    })

  const getAmenityIcon = (amenity: string) => {
    if (amenity.toLowerCase().includes('wifi')) return <Wifi className="w-3.5 h-3.5" />
    if (amenity.toLowerCase().includes('charg')) return <BatteryCharging className="w-3.5 h-3.5" />
    return null
  }

  if (!from || !to || !date) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">No Search Query</h2>
          <p className="text-muted-foreground mb-4">Please search from the homepage</p>
          <Button onClick={() => router.push('/')}>Go to Homepage</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-accent/30">
      {/* Header */}
      <div className="gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-3">
                <span>{from}</span>
                <ArrowRight className="w-5 h-5 text-white/60" />
                <span>{to}</span>
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-sm py-1 px-3">
                {new Date(date).toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </Badge>
              <Badge variant="secondary" className="text-sm py-1 px-3">
                {loading ? '...' : `${filteredSchedules.length} buses found`}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={filterType} onValueChange={(v) => setFilterType(v || 'all')}>
              <SelectTrigger className="w-40" id="filter-type">
                <SelectValue placeholder="Bus Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="AC">AC</SelectItem>
                <SelectItem value="non-AC">Non-AC</SelectItem>
                <SelectItem value="sleeper">Sleeper</SelectItem>
                <SelectItem value="seater">Seater</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <SortAsc className="w-4 h-4 text-muted-foreground" />
            <Select value={sortBy} onValueChange={(v) => setSortBy(v || 'departure')}>
              <SelectTrigger className="w-48" id="sort-by">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="departure">Departure Time</SelectItem>
                <SelectItem value="price">Price (Low to High)</SelectItem>
                <SelectItem value="duration">Duration</SelectItem>
                <SelectItem value="seats">Available Seats</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Results */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="border-0 shadow-md">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-3 flex-1">
                      <Skeleton className="h-5 w-48" />
                      <Skeleton className="h-4 w-32" />
                      <div className="flex gap-2">
                        <Skeleton className="h-6 w-16 rounded-full" />
                        <Skeleton className="h-6 w-16 rounded-full" />
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Skeleton className="h-8 w-24" />
                      <Skeleton className="h-10 w-32" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredSchedules.length === 0 ? (
          <div className="text-center py-20">
            <Bus className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">No Buses Found</h2>
            <p className="text-muted-foreground mb-6">
              No buses available for this route on the selected date.
              <br />
              Try a different date or route.
            </p>
            <Button onClick={() => router.push('/')}>Search Again</Button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSchedules.map((schedule, index) => (
              <Card
                key={schedule.id}
                className="border-0 shadow-md hover:shadow-lg transition-all duration-300 animate-fade-in cursor-pointer group"
                style={{ animationDelay: `${index * 50}ms` }}
                onClick={() => router.push(`/bus/${schedule.id}`)}
              >
                <CardContent className="p-5 md:p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Bus Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-bold text-lg group-hover:text-primary transition-colors">
                          {schedule.bus?.operator_name}
                        </h3>
                        <Badge
                          variant="outline"
                          className={getBusTypeColor(schedule.bus?.type || '')}
                        >
                          {schedule.bus?.type}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">
                        {schedule.bus?.name} • {schedule.bus?.bus_number}
                      </p>

                      {/* Timing */}
                      <div className="flex items-center gap-4 mb-3">
                        <div className="text-center">
                          <p className="text-lg font-bold">{formatTime(schedule.departure_time)}</p>
                          <p className="text-xs text-muted-foreground">{from}</p>
                        </div>
                        <div className="flex-1 flex items-center gap-2">
                          <div className="h-px flex-1 border-t-2 border-dashed border-muted" />
                          <span className="text-xs text-muted-foreground bg-accent px-2 py-0.5 rounded-full whitespace-nowrap">
                            {formatDuration(schedule.departure_time, schedule.arrival_time)}
                          </span>
                          <div className="h-px flex-1 border-t-2 border-dashed border-muted" />
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold">{formatTime(schedule.arrival_time)}</p>
                          <p className="text-xs text-muted-foreground">{to}</p>
                        </div>
                      </div>

                      {/* Amenities */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(schedule.bus?.amenities || []).slice(0, 4).map((amenity: string) => (
                          <span
                            key={amenity}
                            className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-accent text-muted-foreground"
                          >
                            {getAmenityIcon(amenity)}
                            {amenity}
                          </span>
                        ))}
                        {(schedule.bus?.amenities || []).length > 4 && (
                          <span className="text-xs text-muted-foreground">
                            +{(schedule.bus?.amenities || []).length - 4} more
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Price & CTA */}
                    <div className="flex md:flex-col items-center md:items-end justify-between md:justify-start gap-3 md:gap-2 md:min-w-[160px]">
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        <span className="font-medium">4.2</span>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-primary">
                          {formatPrice(schedule.ticket_price || 0)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={schedule.available_seats <= 5 ? 'destructive' : 'secondary'}
                          className="text-xs"
                        >
                          {schedule.available_seats} seats
                        </Badge>
                      </div>
                      <Button className="w-full md:w-auto" id={`select-bus-${schedule.id}`}>
                        Select Seats
                      </Button>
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

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-accent/30 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Bus className="w-10 h-10 text-primary animate-float" />
          <p className="text-muted-foreground">Searching buses...</p>
        </div>
      </div>
    }>
      <SearchContent />
    </Suspense>
  )
}
