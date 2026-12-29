import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Routine Player',
    description: 'Step-by-step supplement routine player',
}

export default function RoutineLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-background text-foreground selection:bg-[#D5DFCE]/60">
            <main className="max-w-md mx-auto min-h-screen relative flex flex-col">
                {children}
            </main>
        </div>
    )
}
