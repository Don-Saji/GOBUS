'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  LayoutDashboard,
  Bus,
  Route,
  CalendarDays,
  Ticket,
  IndianRupee,
  TrendingUp,
  Users,
  ArrowRight,
} from 'lucide-react'
import { formatPrice } from '@/lib/utils'

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalBookings: 0,
    todayBookings: 0,
    totalRevenue: 0,
    activeSchedules: 0,
    totalBuses: 0,
    totalRoutes: 0,
    cancellations: 0,
  })
  const [loading, setLoading] = useState(true)

  const supabase = createClient()

  useEffect(() => {
    const fetchStats = async () => {
      const today = new Date().toISOString().split('T')[0]

      const [
        { count: totalBookings },
        { count: todayBookings },
        { data: revenueData },
        { count: activeSchedules },
        { count: totalBuses },
        { count: totalRoutes },
        { count: cancellations },
      ] = await Promise.all([
        supabase.from('bookings').select('*', { count: 'exact', head: true }),
        supabase.from('bookings').select('*', { count: 'exact', head: true })
          .gte('created_at', today),
        supabase.from('bookings').select('total_price').eq('status', 'confirmed'),
        supabase.from('schedules').select('*', { count: 'exact', head: true })
          .eq('status', 'active'),
        supabase.from('buses').select('*', { count: 'exact', head: true }),
        supabase.from('routes').select('*', { count: 'exact', head: true }),
        supabase.from('bookings').select('*', { count: 'exact', head: true })
          .eq('status', 'cancelled'),
      ])

      const totalRevenue = (revenueData || []).reduce(
        (sum: number, b: Record<string, unknown>) => sum + (Number(b.total_price) || 0), 0
      )

      setStats({
        totalBookings: totalBookings || 0,
        todayBookings: todayBookings || 0,
        totalRevenue,
        activeSchedules: activeSchedules || 0,
        totalBuses: totalBuses || 0,
        totalRoutes: totalRoutes || 0,
        cancellations: cancellations || 0,
      })
      setLoading(false)
    }

    fetchStats()
  }, [supabase])

  const statCards = [
    { title: 'Total Bookings', value: stats.totalBookings, icon: Ticket, color: 'text-blue-500' },
    { title: 'Today\'s Bookings', value: stats.todayBookings, icon: TrendingUp, color: 'text-emerald-500' },
    { title: 'Revenue', value: formatPrice(stats.totalRevenue), icon: IndianRupee, color: 'text-amber-500' },
    { title: 'Active Schedules', value: stats.activeSchedules, icon: CalendarDays, color: 'text-purple-500' },
    { title: 'Buses', value: stats.totalBuses, icon: Bus, color: 'text-pink-500' },
    { title: 'Routes', value: stats.totalRoutes, icon: Route, color: 'text-cyan-500' },
    { title: 'Cancellations', value: stats.cancellations, icon: Users, color: 'text-red-500' },
  ]

  const navItems = [
    { href: '/admin/buses', label: 'Bus Management', icon: Bus, desc: 'Add, edit, delete buses' },
    { href: '/admin/routes', label: 'Route Management', icon: Route, desc: 'Manage routes & pricing' },
    { href: '/admin/schedules', label: 'Schedule Management', icon: CalendarDays, desc: 'Create & manage schedules' },
    { href: '/admin/bookings', label: 'All Bookings', icon: Ticket, desc: 'View & manage bookings' },
  ]

  return (
    <div className="min-h-screen bg-accent/30">
      <div className="gradient-hero">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-3">
            <LayoutDashboard className="w-7 h-7" />
            Admin Dashboard
          </h1>
          <p className="text-white/60 text-sm mt-1">Manage your bus booking platform</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-8">
          {loading ? (
            Array.from({ length: 7 }).map((_, i) => (
              <Card key={i} className="border-0 shadow-md">
                <CardContent className="p-4">
                  <Skeleton className="h-4 w-20 mb-2" />
                  <Skeleton className="h-8 w-16" />
                </CardContent>
              </Card>
            ))
          ) : (
            statCards.map((stat, index) => (
              <Card
                key={stat.title}
                className="border-0 shadow-md animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <stat.icon className={`w-4 h-4 ${stat.color}`} />
                    <span className="text-xs text-muted-foreground">{stat.title}</span>
                  </div>
                  <p className="text-xl font-bold">{stat.value}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Quick Nav */}
        <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {navItems.map((item, index) => (
            <Link key={item.href} href={item.href}>
              <Card
                className="border-0 shadow-md hover:shadow-lg transition-all hover:-translate-y-0.5 cursor-pointer group animate-fade-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <CardContent className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                      <item.icon className="w-5 h-5 text-white" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold mb-1 group-hover:text-primary transition-colors">
                    {item.label}
                  </h3>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
