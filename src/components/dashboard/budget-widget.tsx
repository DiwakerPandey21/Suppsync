'use client'

import Link from 'next/link'
import { DollarSign, TrendingDown } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'

export type BudgetItem = {
    name: string
    costPerServing: number
    currency: string
    servingsRemaining: number
}

interface BudgetWidgetProps {
    items: BudgetItem[]
}

export function BudgetWidget({ items }: BudgetWidgetProps) {
    const safeItems = Array.isArray(items)
        ? items.filter(
              (item) =>
                  item &&
                  Number.isFinite(item.costPerServing) &&
                  item.costPerServing >= 0 &&
                  Number.isFinite(item.servingsRemaining)
          )
        : []

    if (safeItems.length === 0) {
        return (
            <EmptyState
                className="py-8 px-5"
                icon={<DollarSign className="w-5 h-5" />}
                title="Stack Budget Estimator"
                description="Add bottle price and capacity in Library Inventory to estimate monthly and daily stack costs."
                action={
                    <Button asChild variant="outline" size="sm">
                        <Link href="/library">Open Library Inventory</Link>
                    </Button>
                }
            />
        )
    }

    const totalDailyCost = safeItems.reduce((sum, item) => sum + item.costPerServing, 0)
    const monthlyCost = totalDailyCost * 30
    const currency = safeItems[0]?.currency || 'USD'

    const currencySymbol = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'

    return (
        <div className="w-full">
            <div className="bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-[28px] p-5 text-[var(--hv-text)]">
                <div className="flex justify-between items-start mb-5">
                    <div>
                        <h2 className="text-[12.5px] font-semibold text-[var(--hv-mute)] flex items-center gap-1.5">
                            <DollarSign className="w-4 h-4 text-[var(--hv-accent-ink)]" />
                            <span>Stack Budget</span>
                        </h2>
                        <div className="flex items-baseline space-x-1 mt-1">
                            <span className="font-display text-3xl font-bold text-[var(--hv-text)] tabular-nums">{currencySymbol}{monthlyCost.toFixed(0)}</span>
                            <span className="text-xs text-[var(--hv-mute)] font-medium">/mo</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="flex items-center justify-end text-[var(--hv-accent-warm)] space-x-1 mb-0.5">
                            <TrendingDown className="w-3.5 h-3.5" />
                            <span className="text-sm font-bold tabular-nums">{currencySymbol}{totalDailyCost.toFixed(2)}</span>
                        </div>
                        <span className="text-[11px] text-[var(--hv-mute)] font-medium">Per Day</span>
                    </div>
                </div>

                <div className="space-y-2">
                    {safeItems.map((item, idx) => (
                        <div key={`${item.name || 'item'}-${idx}`} className="flex justify-between items-center py-2.5 px-3.5 bg-[var(--hv-pill-bg)] border border-[var(--hv-line)] rounded-2xl">
                            <span className="text-sm font-semibold text-[var(--hv-text)] truncate flex-1 mr-2">{item.name || 'Supplement'}</span>
                            <div className="flex items-center space-x-3 shrink-0 tabular-nums">
                                <span className="text-xs font-medium text-[var(--hv-mute)]">{item.servingsRemaining} left</span>
                                <span className="text-sm font-bold text-[var(--hv-accent-ink)]">{currencySymbol}{item.costPerServing.toFixed(2)}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
