import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Routine Player',
    description: 'Step-by-step supplement routine player',
}

export default function RoutineLayout({ children }: { children: ReactNode }) {
    return (
        <div className="w-full max-w-lg mx-auto pb-[108px] md:pb-8">
            {children}
        </div>
    )
}
