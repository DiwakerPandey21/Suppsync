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
            <h2 className="text-xs font-semibold text-[#8B313C] uppercase tracking-wider pl-1">Restock Alerts</h2>
            {alerts.map(alert => {
                const safeReorderUrl = isSafeHttpUrl(alert.reorderUrl)
                return (
                    <Alert key={alert.id} className="bg-[#E7BCAD]/35 border-[#A82117]/30 text-[#7B1928]">
                        <AlertTriangle className="w-5 h-5 text-[#A82117]" />
                        <AlertTitle className="text-[#7B1928] font-bold">Running Low on {alert.name || 'Supplement'}</AlertTitle>
                        <AlertDescription className="text-[#8B313C] mt-1 flex justify-between items-center gap-2 w-full">
                            <span>Only {alert.amount} {alert.unit} remaining</span>

                            {safeReorderUrl && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs border-[#7B1928]/45 bg-[#FBF5EE] text-[#7B1928] hover:bg-[#7B1928] hover:text-[#F8ECE1] transition-colors shrink-0"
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
