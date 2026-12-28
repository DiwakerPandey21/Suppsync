export default function ChatLayout({ children }: { children: React.ReactNode }) {
    return (
        <main className="w-full max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-2 h-[calc(100dvh-5.5rem)] relative z-10">
            {children}
        </main>
    )
}
