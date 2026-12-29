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
            <h2 className="text-[12.5px] font-semibold text-[var(--hv-mute)] pl-1">Restock Alerts</h2>
            {alerts.map(alert => {
                const safeReorderUrl = isSafeHttpUrl(alert.reorderUrl)
                return (
                    <Alert key={alert.id} className="bg-[var(--hv-warm-bg)] border-[var(--hv-warm-border)] text-[var(--hv-text)]">
                        <AlertTriangle className="w-5 h-5 text-[var(--hv-accent-warm)]" />
                        <AlertTitle className="text-[var(--hv-text)] font-semibold">Running Low on {alert.name || 'Supplement'}</AlertTitle>
                        <AlertDescription className="text-[var(--hv-mute)] mt-1 flex justify-between items-center gap-2 w-full">
                            <span>Only {alert.amount} {alert.unit} remaining</span>

                            {safeReorderUrl && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs shrink-0"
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
