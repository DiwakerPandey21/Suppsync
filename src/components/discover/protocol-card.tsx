'use client'

import { useState } from 'react'
import { Check, Loader2, User2, Zap, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { adoptProtocol } from '@/app/discover/actions'
import { useRouter } from 'next/navigation'

type ProtocolSupplement = {
    name?: string | null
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

const FALLBACK_COLORS = ['#7B1928', '#CF2D20', '#1B6B78', '#E6623D', '#9E5847', '#A82117']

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
        <div className="bg-[#FBF5EE] border border-[#7B1928]/15 rounded-2xl p-6 shadow-[0_6px_24px_rgba(123,25,40,0.06)] relative overflow-hidden group">
            <div className="flex justify-between items-start mb-3 relative z-10 gap-3">
                <h3 className="font-bold text-xl text-[#7B1928] leading-tight">
                    {protocol.title || 'Untitled Protocol'}
                </h3>
                <div className="w-8 h-8 rounded-full bg-[#E5F9FC] flex items-center justify-center border border-[#7B1928]/15 shrink-0">
                    <User2 className="w-4 h-4 text-[#1B6B78]" />
                </div>
            </div>

            <p className="text-[#1B6B78] text-xs font-semibold uppercase tracking-wider mb-3">
                {protocol.author || 'Community'}
            </p>

            {protocol.description && (
                <p className="text-[#8B313C] text-sm mb-5 leading-relaxed">{protocol.description}</p>
            )}

            <div className="space-y-2 mb-6">
                <p className="text-xs font-semibold text-[#8B313C] uppercase tracking-wider">
                    Includes {supplements.length} {supplements.length === 1 ? 'Supplement' : 'Supplements'}
                </p>
                <div className="flex flex-wrap gap-2">
                    {supplements.map((s, idx) => (
                        <span
                            key={idx}
                            className="bg-[#F8ECE1] border border-[#7B1928]/15 text-[#7B1928] text-xs px-2.5 py-1 rounded-md font-medium flex items-center"
                        >
                            <span
                                className="w-2 h-2 rounded-full mr-1.5 shrink-0"
                                style={{
                                    backgroundColor:
                                        s?.color_hex || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
                                }}
                            />
                            {s?.name || 'Supplement'}{' '}
                            {s?.dosage_amount !== undefined && s?.dosage_amount !== null && (
                                <span className="text-[#8B313C] ml-1">
                                    {s.dosage_amount}
                                    {s.dosage_unit || ''}
                                </span>
                            )}
                        </span>
                    ))}
                </div>
            </div>

            {errorMsg && (
                <div className="mb-3 p-2.5 rounded-xl bg-[#CF2D20]/10 border border-[#CF2D20]/30 text-[#A82117] text-xs font-medium flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                </div>
            )}

            <Button
                onClick={handleAdopt}
                disabled={isAdopting || adopted}
                className={`w-full h-11 rounded-xl font-semibold transition-colors cursor-pointer ${
                    adopted
                        ? 'bg-[#E5F9FC] text-[#1B6B78] border border-[#1B6B78]/30 hover:bg-[#E5F9FC]'
                        : 'bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1]'
                }`}
            >
                {isAdopting ? (
                    <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                ) : adopted ? (
                    <span className="flex items-center justify-center">
                        <Check className="w-5 h-5 mr-2" />
                        Stack Adopted
                    </span>
                ) : (
                    <span className="flex items-center justify-center">
                        <Zap className="w-4 h-4 mr-2" />
                        Adopt This Stack
                    </span>
                )}
            </Button>
        </div>
    )
}
