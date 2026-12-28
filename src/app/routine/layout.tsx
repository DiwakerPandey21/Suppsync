import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Routine Player',
    description: 'Step-by-step supplement routine player',
}

export default function RoutineLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-[#070b14] text-white selection:bg-blue-500/30">
            <main className="max-w-md mx-auto h-screen relative overflow-hidden">
                {children}
            </main>
        </div>
    )
}
