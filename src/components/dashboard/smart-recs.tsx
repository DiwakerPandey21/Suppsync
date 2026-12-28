'use client'

import { useState } from 'react'
import { Lightbulb, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { GlassCard } from './glass-card'
import { motion, AnimatePresence } from 'framer-motion'

export function SmartRecs() {
    const supabase = createClient()
    const [recs, setRecs] = useState<string[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [isOpen, setIsOpen] = useState(false)
    const [generated, setGenerated] = useState(false)

    const generate = async () => {
        if (generated) {
            setIsOpen(!isOpen)
            return
        }
        setIsLoading(true)
        setIsOpen(true)

        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const { data: supps } = await supabase
                .from('supplements')
                .select('name, form')
                .eq('user_id', user.id)

            const { data: scores } = await supabase
                .from('subjective_scores')
                .select('energy_score, focus_score, sleep_score')
                .eq('user_id', user.id)
                .order('record_date', { ascending: false })
                .limit(7)

            const prompt = `You are a supplement protocol advisor. Based on this user's stack and recent scores, give 3 short practical tips for today.

Stack: ${JSON.stringify(supps?.map(s => `${s.name} (${s.form})`) || [])}
Recent scores (last 7 days): ${JSON.stringify(scores || [])}

Return ONLY a JSON array of 3 strings, each under 70 chars.`

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt })
            })
            if (res.ok) {
                const data = await res.json()
                let parsed = data.response
                if (typeof parsed === 'string') {
                    parsed = parsed.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
                    parsed = JSON.parse(parsed)
                }
                setRecs(Array.isArray(parsed) ? parsed : [])
                setGenerated(true)
            }
        } catch (err) {
            console.error('Smart tips error:', err)
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="w-full">
            <button
                onClick={generate}
                className="w-full flex items-center justify-between p-4 bg-[#FBF5EE] border border-[#7B1928]/14 rounded-2xl hover:bg-[#E7BCAD]/35 transition-colors cursor-pointer shadow-[0_6px_20px_rgba(123,25,40,0.05)]"
            >
                <div className="flex items-center space-x-2">
                    <Lightbulb className="w-4 h-4 text-[#A82117]" />
                    <span className="text-sm font-semibold text-[#7B1928]">Daily Stack Tips</span>
                </div>
                {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#A82117]" />
                ) : isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#8B313C]" />
                ) : (
                    <ChevronDown className="w-4 h-4 text-[#8B313C]" />
                )}
            </button>

            <AnimatePresence>
                {isOpen && recs.length > 0 && (
                    <motion.div
                        className="mt-2 space-y-2"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        {recs.map((rec, i) => (
                            <GlassCard key={i} gradient="amber" padding={false} className="p-4">
                                <div className="flex items-start space-x-2">
                                    <span className="text-[#A82117] font-bold text-xs">{i + 1}.</span>
                                    <p className="text-xs text-[#7B1928] leading-relaxed">{rec}</p>
                                </div>
                            </GlassCard>
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
