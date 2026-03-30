'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import {
  Bus,
  MapPin,
  CalendarDays,
  Search,
  ArrowRightLeft,
  Shield,
  Clock,
  Headphones,
  Ticket,
  Star,
  TrendingUp,
} from 'lucide-react'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'

export default function HomePage() {
  const router = useRouter()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [date, setDate] = useState<Date | undefined>(new Date())
  const [cities, setCities] = useState<string[]>([])
  const [fromSuggestions, setFromSuggestions] = useState<string[]>([])
  const [toSuggestions, setToSuggestions] = useState<string[]>([])
  const [showFromSuggestions, setShowFromSuggestions] = useState(false)
  const [showToSuggestions, setShowToSuggestions] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    const fetchCities = async () => {
      const { data: routes } = await supabase
        .from('routes')
        .select('origin, destination')
      if (routes) {
        const allCities = [...new Set([
          ...routes.map(r => r.origin),
          ...routes.map(r => r.destination),
        ])].sort()
        setCities(allCities)
      }
    }
    fetchCities()
  }, [supabase])

  const filterCities = useCallback((query: string) => {
    if (!query) return []
    return cities.filter(c =>
      c.toLowerCase().includes(query.toLowerCase())
    )
  }, [cities])

  const handleFromChange = (value: string) => {
    setFrom(value)
    setFromSuggestions(filterCities(value))
    setShowFromSuggestions(value.length > 0)
  }

  const handleToChange = (value: string) => {
    setTo(value)
    setToSuggestions(filterCities(value))
    setShowToSuggestions(value.length > 0)
  }

  const swapCities = () => {
    const temp = from
    setFrom(to)
    setTo(temp)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!from || !to || !date) return

    const params = new URLSearchParams({
      from,
      to,
      date: format(date, 'yyyy-MM-dd'),
    })
    router.push(`/search?${params.toString()}`)
  }

  const features = [
    { icon: Shield, title: 'Safe Travel', desc: 'Verified operators & sanitized buses' },
    { icon: Clock, title: 'Live Tracking', desc: 'Track your bus in real time' },
    { icon: Headphones, title: '24/7 Support', desc: 'Round the clock customer care' },
    { icon: Ticket, title: 'Easy Cancellation', desc: 'Hassle-free refund process' },
  ]

  const popularRoutes = [
    { from: 'Bangalore', to: 'Chennai', price: '₹800', time: '6h' },
    { from: 'Mumbai', to: 'Pune', price: '₹400', time: '3h' },
    { from: 'Delhi', to: 'Jaipur', price: '₹600', time: '5h' },
    { from: 'Bangalore', to: 'Goa', price: '₹1,100', time: '8h' },
    { from: 'Hyderabad', to: 'Mumbai', price: '₹1,500', time: '12h' },
    { from: 'Bangalore', to: 'Hyderabad', price: '₹1,200', time: '8h' },
  ]

  const stats = [
    { value: '2000+', label: 'Bus Operators' },
    { value: '15000+', label: 'Routes' },
    { value: '50L+', label: 'Happy Travelers' },
    { value: '500+', label: 'Cities' },
  ]

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative gradient-hero overflow-hidden">
        {/* Decorative elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-white/5 animate-float" />
          <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-white/5 animate-float" style={{ animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/3 w-40 h-40 rounded-full bg-white/3 animate-float" style={{ animationDelay: '2s' }} />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-24 md:pt-24 md:pb-32">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 text-white/90 text-sm font-medium mb-6 backdrop-blur-sm">
              <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
              India&apos;s #1 Bus Booking Platform
            </div>
            <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 tracking-tight">
              Book Bus Tickets
              <br />
              <span className="bg-gradient-to-r from-red-200 to-orange-200 bg-clip-text text-transparent">
                Anytime, Anywhere
              </span>
            </h1>
            <p className="text-base md:text-lg text-white/70 max-w-2xl mx-auto">
              Travel comfortably with over 2000+ trusted bus operators across 15,000+ routes.
              Best prices guaranteed!
            </p>
          </div>

          {/* Search Form */}
          <Card className="max-w-4xl mx-auto border-0 shadow-2xl shadow-black/20">
            <CardContent className="p-4 md:p-6">
              <form onSubmit={handleSearch}>
                <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr,1fr,auto] gap-3 items-end">
                  {/* From */}
                  <div className="relative">
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">From</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                      <Input
                        id="search-from"
                        placeholder="Enter city"
                        value={from}
                        onChange={(e) => handleFromChange(e.target.value)}
                        onFocus={() => setShowFromSuggestions(from.length > 0)}
                        onBlur={() => setTimeout(() => setShowFromSuggestions(false), 200)}
                        className="pl-10 h-12 text-base"
                        required
                      />
                    </div>
                    {showFromSuggestions && fromSuggestions.length > 0 && (
                      <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border rounded-xl shadow-xl max-h-48 overflow-y-auto">
                        {fromSuggestions.map((city) => (
                          <button
                            key={city}
                            type="button"
                            className="w-full text-left px-4 py-2.5 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                            onMouseDown={() => {
                              setFrom(city)
                              setShowFromSuggestions(false)
                            }}
                          >
                            <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                            {city}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Swap */}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={swapCities}
                    className="rounded-full h-10 w-10 self-end mb-1 shrink-0"
                    id="swap-cities"
                  >
                    <ArrowRightLeft className="w-4 h-4" />
                  </Button>

                  {/* To */}
                  <div className="relative">
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">To</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
                      <Input
                        id="search-to"
                        placeholder="Enter city"
                        value={to}
                        onChange={(e) => handleToChange(e.target.value)}
                        onFocus={() => setShowToSuggestions(to.length > 0)}
                        onBlur={() => setTimeout(() => setShowToSuggestions(false), 200)}
                        className="pl-10 h-12 text-base"
                        required
                      />
                    </div>
                    {showToSuggestions && toSuggestions.length > 0 && (
                      <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border rounded-xl shadow-xl max-h-48 overflow-y-auto">
                        {toSuggestions.map((city) => (
                          <button
                            key={city}
                            type="button"
                            className="w-full text-left px-4 py-2.5 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                            onMouseDown={() => {
                              setTo(city)
                              setShowToSuggestions(false)
                            }}
                          >
                            <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                            {city}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Date */}
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Date</label>
                    <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                      <PopoverTrigger
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "w-full h-12 justify-start text-left font-normal text-base",
                          !date && "text-muted-foreground"
                        )}
                        id="search-date"
                      >
                        <CalendarDays className="mr-2 h-4 w-4 text-primary" />
                        {date ? format(date, 'dd MMM yyyy') : 'Pick a date'}
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={date}
                          onSelect={(d) => {
                            setDate(d)
                            setCalendarOpen(false)
                          }}
                          disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Search Button */}
                  <Button
                    type="submit"
                    size="lg"
                    className="h-12 px-8 text-base font-semibold self-end"
                    id="search-submit"
                  >
                    <Search className="w-4 h-4 mr-2" />
                    Search
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Stats */}
      <section className="py-8 border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-2xl md:text-3xl font-bold text-primary">{stat.value}</p>
                <p className="text-sm text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-3">Why Choose GOBUS?</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              We make your bus travel experience smooth, safe, and affordable.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <Card
                key={feature.title}
                className="group border-0 shadow-lg shadow-black/5 dark:shadow-black/10 hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <CardContent className="p-6 text-center">
                  <div className="w-14 h-14 rounded-2xl gradient-primary flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                    <feature.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Routes */}
      <section className="py-16 md:py-20 bg-accent/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold mb-2">Popular Routes</h2>
              <p className="text-muted-foreground">Most traveled routes with best availability</p>
            </div>
            <TrendingUp className="w-8 h-8 text-primary hidden md:block" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {popularRoutes.map((route) => (
              <Card
                key={`${route.from}-${route.to}`}
                className="group cursor-pointer border-0 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5"
                onClick={() => {
                  setFrom(route.from)
                  setTo(route.to)
                  router.push(
                    `/search?from=${route.from}&to=${route.to}&date=${format(
                      new Date(),
                      'yyyy-MM-dd'
                    )}`
                  )
                }}
              >
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="font-medium">{route.from}</span>
                      </div>
                      <ArrowRightLeft className="w-3.5 h-3.5 text-muted-foreground" />
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <span className="font-medium">{route.to}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t">
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Clock className="w-3.5 h-3.5" />
                      {route.time}
                    </div>
                    <span className="text-lg font-bold text-primary">{route.price}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <div className="rounded-3xl gradient-hero p-10 md:p-16 relative overflow-hidden">
            <div className="absolute inset-0 overflow-hidden">
              <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-white/5" />
              <div className="absolute -bottom-10 -left-10 w-40 h-40 rounded-full bg-white/5" />
            </div>
            <div className="relative">
              <Bus className="w-12 h-12 text-white/80 mx-auto mb-6 animate-float" />
              <h2 className="text-2xl md:text-4xl font-bold text-white mb-4">
                Ready to Travel?
              </h2>
              <p className="text-white/70 mb-8 max-w-lg mx-auto">
                Book your bus tickets now and enjoy a comfortable journey at the best prices.
              </p>
              <Button
                size="lg"
                variant="secondary"
                className="text-base px-8 h-12 font-semibold"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <Search className="w-4 h-4 mr-2" />
                Search Buses
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
