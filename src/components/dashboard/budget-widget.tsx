'use client'

import { DollarSign, TrendingDown } from 'lucide-react'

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
    if (!items || items.length === 0) return null

    const safeItems = items.filter(
        (item) =>
            item &&
            Number.isFinite(item.costPerServing) &&
            item.costPerServing >= 0 &&
            Number.isFinite(item.servingsRemaining)
    )
    if (safeItems.length === 0) return null

    const totalDailyCost = safeItems.reduce((sum, item) => sum + item.costPerServing, 0)
    const monthlyCost = totalDailyCost * 30
    const currency = safeItems[0]?.currency || 'USD'

    const currencySymbol = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$'

    return (
        <div className="w-full">
            <div className="bg-[#FBF5EE] border border-[#7B1928]/14 shadow-[0_6px_24px_rgba(123,25,40,0.06)] rounded-3xl p-5">
                <div className="flex justify-between items-start mb-5">
                    <div>
                        <h2 className="text-xs font-semibold text-[#8B313C] uppercase tracking-wider flex items-center">
                            <DollarSign className="w-4 h-4 mr-1.5 text-[#7B1928]" />
                            Stack Budget
                        </h2>
                        <div className="flex items-baseline space-x-1 mt-1">
                            <span className="text-3xl font-black text-[#7B1928]">{currencySymbol}{monthlyCost.toFixed(0)}</span>
                            <span className="text-xs text-[#8B313C] font-medium">/mo</span>
                        </div>
                    </div>
                    <div className="text-right">
                        <div className="flex items-center justify-end text-[#1B6B78] space-x-1 mb-1">
                            <TrendingDown className="w-3.5 h-3.5" />
                            <span className="text-sm font-bold">{currencySymbol}{totalDailyCost.toFixed(2)}</span>
                        </div>
                        <span className="text-[11px] text-[#8B313C] font-medium uppercase tracking-wider">Per Day</span>
                    </div>
                </div>

                <div className="space-y-2">
                    {safeItems.map((item, idx) => (
                        <div key={`${item.name || 'item'}-${idx}`} className="flex justify-between items-center py-2.5 px-3 bg-[#F8ECE1] border border-[#7B1928]/10 rounded-xl">
                            <span className="text-sm font-semibold text-[#7B1928] truncate flex-1 mr-2">{item.name || 'Supplement'}</span>
                            <div className="flex items-center space-x-3 shrink-0">
                                <span className="text-xs font-medium text-[#8B313C]">{item.servingsRemaining} left</span>
                                <span className="text-sm font-bold text-[#7B1928]">{currencySymbol}{item.costPerServing.toFixed(2)}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
