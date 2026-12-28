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
                    className={`flex items-center justify-between p-3 rounded-2xl border ${
                        alert.days_left <= 0
                            ? 'bg-[#CF2D20]/10 border-[#CF2D20]/35'
                            : alert.days_left <= 7
                                ? 'bg-[#E7BCAD]/45 border-[#9E5847]/45'
                                : 'bg-[#FBF5EE] border-[#7B1928]/14'
                    }`}
                >
                    <div className="flex items-center space-x-2 min-w-0">
                        <AlertTriangle className={`w-4 h-4 shrink-0 ${
                            alert.days_left <= 0 ? 'text-[#A82117]' : alert.days_left <= 7 ? 'text-[#7B1928]' : 'text-[#8B313C]'
                        }`} />
                        <span className="text-xs font-semibold text-[#7B1928] truncate">{alert.name}</span>
                    </div>
                    <div className="flex items-center space-x-1 shrink-0 ml-2">
                        <Calendar className="w-3 h-3 text-[#8B313C]" />
                        <span className={`text-[11px] font-bold ${
                            alert.days_left <= 0 ? 'text-[#A82117]' : alert.days_left <= 7 ? 'text-[#3D0B13]' : 'text-[#8B313C]'
                        }`}>
                            {alert.days_left <= 0 ? 'EXPIRED' : `${alert.days_left}d left`}
                        </span>
                    </div>
                </div>
            ))}
        </div>
    )
}
