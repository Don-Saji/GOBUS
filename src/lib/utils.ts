import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price)
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(date))
}

export function formatTime(date: string | Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(date))
}

export function formatDuration(departure: string, arrival: string): string {
  const dep = new Date(departure)
  const arr = new Date(arrival)
  const diffMs = arr.getTime() - dep.getTime()
  const hours = Math.floor(diffMs / (1000 * 60 * 60))
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
  return `${hours}h ${minutes}m`
}

export function generateBookingReference(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let result = 'GB'
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

export function getTimeSlot(time: string): string {
  const hour = new Date(time).getHours()
  if (hour >= 0 && hour < 6) return 'night'
  if (hour >= 6 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 18) return 'afternoon'
  return 'evening'
}

export function getBusTypeColor(type: string): string {
  switch (type) {
    case 'AC': return 'bg-blue-500/10 text-blue-500 border-blue-500/20'
    case 'sleeper': return 'bg-purple-500/10 text-purple-500 border-purple-500/20'
    case 'seater': return 'bg-green-500/10 text-green-500 border-green-500/20'
    case 'non-AC': return 'bg-orange-500/10 text-orange-500 border-orange-500/20'
    default: return 'bg-gray-500/10 text-gray-500 border-gray-500/20'
  }
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'confirmed': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
    case 'pending': return 'bg-amber-500/10 text-amber-500 border-amber-500/20'
    case 'cancelled': return 'bg-red-500/10 text-red-500 border-red-500/20'
    case 'active': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
    default: return 'bg-gray-500/10 text-gray-500 border-gray-500/20'
  }
}
