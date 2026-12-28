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
                        name: supp?.name || 'Unknown',
                        expiry_date: item.expiry_date,
                        days_left: daysLeft,
                    }
                })
                .filter((a) => a.days_left <= 30 && a.days_left > -7)
                .sort((a, b) => a.days_left - b.days_left)

            setAlerts(expiring)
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
                    className={`flex items-center justify-between p-3 rounded-2xl border ${
                        alert.days_left <= 0
                            ? 'bg-rose-500/10 border-rose-500/20'
                            : alert.days_left <= 7
                                ? 'bg-amber-500/10 border-amber-500/20'
                                : 'bg-slate-900/60 border-white/[0.08]'
                    }`}
                >
                    <div className="flex items-center space-x-2">
                        <AlertTriangle className={`w-4 h-4 ${
                            alert.days_left <= 0 ? 'text-rose-400' : alert.days_left <= 7 ? 'text-amber-400' : 'text-slate-400'
                        }`} />
                        <span className="text-xs font-medium text-white">{alert.name}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span className={`text-[11px] font-bold ${
                            alert.days_left <= 0 ? 'text-rose-400' : alert.days_left <= 7 ? 'text-amber-400' : 'text-slate-400'
                        }`}>
                            {alert.days_left <= 0 ? 'EXPIRED' : `${alert.days_left}d left`}
                        </span>
                    </div>
                </div>
            ))}
        </div>
    )
}
