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
                className="rounded-3xl py-8 px-5"
                icon={<DollarSign className="w-5 h-5 text-[#2D4B3A]" />}
                title="Stack Budget Estimator"
                description="Add bottle price and capacity in Library -> Inventory to estimate monthly and daily stack costs."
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
            <div className="bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)] rounded-3xl p-5">
                <div className="flex justify-between items-start mb-5">
                    <div>
                        <h2 className="text-xs font-semibold text-[#4A5D4D] uppercase tracking-wider flex items-center">
                            <DollarSign className="w-4 h-4 mr-1.5 text-[#2D4B3A]" />
                            Stack Budget
                        </h2>
                        <div className="flex items-baseline space-x-1 mt-1">
                            <span className="text-3xl font-black text-[#2D4B3A]">{currencySymbol}{monthlyCost.toFixed(0)}</span>
                            <span className="text-xs text-[#4A5D4D] font-medium">/mo</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="flex items-center justify-end text-[#445642] space-x-1 mb-1">
                            <TrendingDown className="w-3.5 h-3.5" />
                            <span className="text-sm font-bold">{currencySymbol}{totalDailyCost.toFixed(2)}</span>
                        </div>
                        <span className="text-[11px] text-[#4A5D4D] font-medium uppercase tracking-wider">Per Day</span>
                    </div>
                </div>

                <div className="space-y-2">
                    {safeItems.map((item, idx) => (
                        <div key={`${item.name || 'item'}-${idx}`} className="flex justify-between items-center py-2.5 px-3 bg-[#F6F1E5] border border-[#2D4B3A]/10 rounded-xl">
                            <span className="text-sm font-semibold text-[#2D4B3A] truncate flex-1 mr-2">{item.name || 'Supplement'}</span>
                            <div className="flex items-center space-x-3 shrink-0">
                                <span className="text-xs font-medium text-[#4A5D4D]">{item.servingsRemaining} left</span>
                                <span className="text-sm font-bold text-[#2D4B3A]">{currencySymbol}{item.costPerServing.toFixed(2)}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
