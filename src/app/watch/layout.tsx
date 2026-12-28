import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync Watch',
    description: 'Supplement tracker view for Apple Watch and Wear OS',
    appleWebApp: {
        title: 'SuppSync Watch',
        statusBarStyle: 'black-translucent',
        capable: true,
    },
}

export default function WatchLayout({ children }: { children: ReactNode }) {
    return (
        <div className="min-h-screen bg-[#070b14] flex items-center justify-center p-4 selection:bg-blue-500/30">
            <div className="bg-black w-full max-w-[320px] h-[380px] rounded-[48px] border-[12px] border-zinc-900 shadow-2xl overflow-y-auto relative ring-1 ring-white/10 no-scrollbar">
                <main className="w-full min-h-full px-4 py-6 pb-12 relative flex flex-col">
                    {children}
                </main>
            </div>
        </div>
    )
}
