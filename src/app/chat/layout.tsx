export default function ChatLayout({ children }: { children: React.ReactNode }) {
    return (
        <main className="w-full max-w-[var(--content-max-width)] mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-24 lg:pb-6 h-[calc(100dvh-5.5rem)] lg:h-[calc(100dvh-1rem)] relative z-10">
            {children}
        </main>
    )
}
