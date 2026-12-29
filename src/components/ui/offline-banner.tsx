'use client'

import { useSyncExternalStore } from 'react'
import { WifiOff } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

function subscribeOnlineStatus(callback: () => void) {
    window.addEventListener('offline', callback)
    window.addEventListener('online', callback)
    return () => {
        window.removeEventListener('offline', callback)
        window.removeEventListener('online', callback)
    }
}

function getOnlineSnapshot() {
    return navigator.onLine
}

function getServerSnapshot() {
    return true
}

export function OfflineBanner() {
    const isOnline = useSyncExternalStore(
        subscribeOnlineStatus,
        getOnlineSnapshot,
        getServerSnapshot
    )
    const isOffline = !isOnline

    return (
        <AnimatePresence>
            {isOffline && (
                <motion.div
                    role="status"
                    className="hv-glass hv-strong fixed top-3 left-1/2 -translate-x-1/2 z-[100] rounded-full border-[var(--hv-destructive-border)] px-4 py-2 text-xs font-semibold text-[var(--hv-destructive-text)] flex items-center justify-center gap-2"
                    initial={{ y: -40, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -40, opacity: 0 }}
                >
                    <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>You&apos;re offline. Some features may be limited.</span>
                </motion.div>
            )}
        </AnimatePresence>
    )
}
