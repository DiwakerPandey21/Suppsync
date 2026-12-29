import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync Watch',
    description: 'Supplement tracker view for Apple Watch and Wear OS',
    appleWebApp: {
        title: 'SuppSync Watch',
        statusBarStyle: 'default',
        capable: true,
    },
}

export default function WatchLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 selection:bg-[#D5DFCE]/60">
            <div className="bg-[#FCF9F2] w-full max-w-[320px] h-[380px] max-h-[82vh] rounded-[48px] border-[12px] border-[#20372A] shadow-2xl shadow-[#1A2E23]/20 overflow-y-auto relative ring-2 ring-[#2D4B3A]/25 no-scrollbar">
                <main className="w-full min-h-full px-4 py-6 pb-12 relative flex flex-col">
                    {children}
                </main>
            </div>
        </div>
    )
}
