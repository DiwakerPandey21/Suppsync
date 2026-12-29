'use client'

import { useState } from 'react'
import { Check, Loader2, User2, Zap, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/haven/haven-controls'
import { adoptProtocol } from '@/app/discover/actions'
import { HAVEN_SUPPLEMENT_COLORS } from '@/lib/library-helpers'
import { useRouter } from 'next/navigation'

type ProtocolSupplement = {
    name?: string | null
    brand?: string | null
    dosage_amount?: number
    dosage_unit?: string
    color_hex?: string
}

type Protocol = {
    id: string
    title?: string | null
    description?: string | null
    author?: string | null
    tags?: string[] | null
    supplements?: ProtocolSupplement[] | null
}

export function ProtocolCard({ protocol }: { protocol: Protocol }) {
    const [isAdopting, setIsAdopting] = useState(false)
    const [adopted, setAdopted] = useState(false)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const router = useRouter()

    const supplements = Array.isArray(protocol.supplements) ? protocol.supplements : []

    const handleAdopt = async () => {
        setErrorMsg(null)
        setIsAdopting(true)
        try {
            const result = await adoptProtocol(protocol.id)
            if (result?.error) {
                setErrorMsg(result.error)
                return
            }
            if (result?.success) {
                setAdopted(true)
                setTimeout(() => {
                    router.push('/dashboard')
                }, 1000)
            }
        } catch {
            setErrorMsg('Failed to adopt protocol. Please try again.')
        } finally {
            setIsAdopting(false)
        }
    }

    return (
        <Card className="p-6 space-y-4">
            <div className="flex justify-between items-start gap-3">
                <div className="space-y-1 min-w-0">
                    <h3 className="font-semibold text-xl text-[var(--hv-text)] leading-tight">
                        {protocol.title || 'Untitled Protocol'}
                    </h3>
                    <p className="text-[var(--hv-accent-ink)] text-xs font-semibold">
                        {protocol.author || 'Community'}
                    </p>
                </div>
                <div className="w-9 h-9 rounded-full bg-[var(--hv-pill-bg)] flex items-center justify-center border border-[var(--hv-pill-border)] shrink-0">
                    <User2 className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                </div>
            </div>

            {protocol.description && (
                <p className="text-[var(--hv-mute)] text-sm leading-relaxed">{protocol.description}</p>
            )}

            <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--hv-mute)]">
                    Includes {supplements.length} {supplements.length === 1 ? 'supplement' : 'supplements'}
                </p>
                <div className="flex flex-wrap gap-2">
                    {supplements.map((s, idx) => (
                        <span
                            key={idx}
                            className="bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] text-[var(--hv-text)] text-xs px-3 py-1 rounded-full font-medium flex items-center"
                        >
                            <span
                                className="w-2 h-2 rounded-full mr-2 shrink-0"
                                style={{
                                    backgroundColor:
                                        s?.color_hex ||
                                        HAVEN_SUPPLEMENT_COLORS[idx % HAVEN_SUPPLEMENT_COLORS.length],
                                }}
                            />
                            <span>{s?.name || 'Supplement'}</span>
                            {s?.brand && s.brand.trim() && s.brand.trim().toLowerCase() !== 'generic' ? (
                                <span className="text-[var(--hv-mute)] ml-1">({s.brand.trim()})</span>
                            ) : null}
                            {s?.dosage_amount !== undefined && s?.dosage_amount !== null && (
                                <span className="text-[var(--hv-mute)] ml-1.5 tabular-nums">
                                    {s.dosage_amount}
                                    {s.dosage_unit || ''}
                                </span>
                            )}
                        </span>
                    ))}
                </div>
            </div>

            {errorMsg && (
                <div
                    role="alert"
                    className="p-3 rounded-2xl bg-[var(--hv-destructive-bg)] border border-[var(--hv-destructive-border)] text-[var(--hv-destructive-text)] text-xs font-medium flex items-center gap-2"
                >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                </div>
            )}

            <Button
                onClick={handleAdopt}
                disabled={isAdopting || adopted}
                variant={adopted ? 'mint' : 'default'}
                className="w-full h-11 font-semibold cursor-pointer"
            >
                {isAdopting ? (
                    <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                ) : adopted ? (
                    <span className="flex items-center justify-center gap-2">
                        <Check className="w-5 h-5" aria-hidden="true" />
                        <span>Stack adopted</span>
                    </span>
                ) : (
                    <span className="flex items-center justify-center gap-2">
                        <Zap className="w-4 h-4" aria-hidden="true" />
                        <span>Adopt this stack</span>
                    </span>
                )}
            </Button>
        </Card>
    )
}
