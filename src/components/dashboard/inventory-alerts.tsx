import { AlertTriangle, ShoppingCart } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

export type InventoryAlertItem = {
    id: string
    name: string
    amount: number
    unit: string
    reorderUrl: string | null
}

interface InventoryAlertsProps {
    alerts: InventoryAlertItem[]
}

function isSafeHttpUrl(url: string | null | undefined): string | null {
    if (!url || typeof url !== 'string') return null
    try {
        const parsed = new URL(url.trim())
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.toString()
        }
    } catch {
        return null
    }
    return null
}

export function InventoryAlerts({ alerts }: InventoryAlertsProps) {
    if (!alerts || alerts.length === 0) return null

    return (
        <div className="w-full space-y-3">
            <h2 className="text-xs font-semibold text-[#4A5D4D] uppercase tracking-wider pl-1">Restock Alerts</h2>
            {alerts.map(alert => {
                const safeReorderUrl = isSafeHttpUrl(alert.reorderUrl)
                return (
                    <Alert key={alert.id} className="bg-[#D5DFCE]/35 border-[#7D2A1B]/30 text-[#2D4B3A]">
                        <AlertTriangle className="w-5 h-5 text-[#7D2A1B]" />
                        <AlertTitle className="text-[#2D4B3A] font-bold">Running Low on {alert.name || 'Supplement'}</AlertTitle>
                        <AlertDescription className="text-[#4A5D4D] mt-1 flex justify-between items-center gap-2 w-full">
                            <span>Only {alert.amount} {alert.unit} remaining</span>

                            {safeReorderUrl && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs border-[#2D4B3A]/45 bg-[#FCF9F2] text-[#2D4B3A] hover:bg-[#2D4B3A] hover:text-[#F6F1E5] transition-colors shrink-0"
                                    onClick={() => window.open(safeReorderUrl, '_blank', 'noopener,noreferrer')}
                                >
                                    <ShoppingCart className="w-3 h-3 mr-1.5" />
                                    Reorder
                                </Button>
                            )}
                        </AlertDescription>
                    </Alert>
                )
            })}
        </div>
    )
}
