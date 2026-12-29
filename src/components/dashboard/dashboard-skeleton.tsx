'use client'

import { Window } from '@/components/haven/haven-controls'

export function DashboardSkeleton() {
    return (
        <Window>
            <div
                role="status"
                aria-label="Loading dashboard"
                className="space-y-6 animate-pulse"
            >
                <div className="hv-grid">
                    <div className="hv-col">
                        <div className="h-[228px] rounded-[28px] bg-[var(--hv-card)] border border-[var(--hv-line)]" />
                        <div className="hv-split">
                            <div className="hv-col">
                                <div className="h-[70px] rounded-[40px] bg-[var(--hv-card)] border border-[var(--hv-line)]" />
                                <div className="h-[180px] rounded-[28px] bg-[var(--hv-card)] border border-[var(--hv-line)]" />
                            </div>
                            <div className="hv-col">
                                <div className="h-[224px] rounded-[28px] bg-[var(--hv-card)] border border-[var(--hv-line)]" />
                                <div className="h-[70px] rounded-[40px] bg-[var(--hv-card)] border border-[var(--hv-line)]" />
                            </div>
                        </div>
                    </div>
                    <div className="hv-col">
                        <div className="h-[402px] rounded-[28px] bg-[var(--hv-card)] border border-[var(--hv-line)]" />
                        <div className="h-[140px] rounded-[28px] bg-[var(--hv-card)] border border-[var(--hv-line)]" />
                    </div>
                </div>
                <span className="sr-only">Loading dashboard...</span>
            </div>
        </Window>
    )
}
