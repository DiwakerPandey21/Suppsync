'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase/client'
import { AlertTriangle, Calendar } from 'lucide-react'

type ExpiryAlert = {
    id: string
    name: string
    expiry_date: string
    days_left: number
}

interface ExpiryRow {
    id: string
    expiry_date: string
    supplements: { name: string } | { name: string }[] | null
}

export function ExpiryAlerts() {
    const [alerts, setAlerts] = useState<ExpiryAlert[]>([])

    useEffect(() => {
        const supabase = createClient()
        let active = true

        async function load() {
            try {
                const { data: { user } } = await supabase.auth.getUser()
                if (!user || !active) return

                const { data: inv } = await supabase
                    .from('inventory')
                    .select('id, expiry_date, supplements(name)')
                    .eq('user_id', user.id)
                    .not('expiry_date', 'is', null)

                if (!inv || !active) return

                const today = new Date()
                const expiring = (inv as ExpiryRow[])
                    .map((item) => {
                        const supp = Array.isArray(item.supplements) ? item.supplements[0] : item.supplements
                        const expDate = new Date(item.expiry_date)
                        const daysLeft = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
                        return {
                            id: item.id,
                            name: supp?.name || 'Unknown Supplement',
                            expiry_date: item.expiry_date,
                            days_left: daysLeft,
                        }
                    })
                    .filter((a) => Number.isFinite(a.days_left) && a.days_left <= 30 && a.days_left > -7)
                    .sort((a, b) => a.days_left - b.days_left)

                setAlerts(expiring)
            } catch (err) {
                console.error('Failed to load expiry alerts:', err)
            }
        }

        load()
        return () => { active = false }
    }, [])

    if (alerts.length === 0) return null

    return (
        <div className="w-full space-y-2">
            {alerts.map((alert) => (
                <div
                    key={alert.id}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border ${
                        alert.days_left <= 0
                            ? 'bg-[var(--hv-destructive-bg)] border-[var(--hv-destructive-border)]'
                            : alert.days_left <= 7
                                ? 'bg-[var(--hv-warm-bg)] border-[var(--hv-warm-border)]'
                                : 'bg-[var(--hv-card)] border-[var(--hv-line)]'
                    }`}
                >
                    <div className="flex items-center space-x-2 min-w-0">
                        <AlertTriangle className={`w-4 h-4 shrink-0 ${
                            alert.days_left <= 0 ? 'text-[var(--hv-destructive-text)]' : alert.days_left <= 7 ? 'text-[var(--hv-accent-warm)]' : 'text-[var(--hv-mute)]'
                        }`} />
                        <span className="text-xs font-semibold text-[var(--hv-text)] truncate">{alert.name}</span>
                    </div>
                    <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                        <Calendar className="w-3 h-3 text-[var(--hv-mute)]" />
                        <span className={`text-[11px] font-bold tabular-nums ${
                            alert.days_left <= 0 ? 'text-[var(--hv-destructive-text)]' : alert.days_left <= 7 ? 'text-[var(--hv-accent-warm)]' : 'text-[var(--hv-mute)]'
                        }`}>
                            {alert.days_left <= 0 ? 'Expired' : `${alert.days_left}d left`}
                        </span>
                    </div>
                </div>
            ))}
        </div>
    )
}
