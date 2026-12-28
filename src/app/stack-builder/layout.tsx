import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Stack Builder',
    description: 'Build a supplement stack tailored to your training and wellness goals.',
}

export default function StackBuilderLayout({ children }: { children: React.ReactNode }) {
    return (
        <main className="w-full max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            {children}
        </main>
    )
}
