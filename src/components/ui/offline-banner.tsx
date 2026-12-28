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
                    className="fixed top-0 left-0 right-0 z-[100] bg-[#CF2D20] text-white text-center py-2 px-4 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
                    initial={{ y: -40 }}
                    animate={{ y: 0 }}
                    exit={{ y: -40 }}
                >
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>You&apos;re offline. Some features may be limited.</span>
                </motion.div>
            )}
        </AnimatePresence>
    )
}
