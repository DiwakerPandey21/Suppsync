'use client'

import { useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Loader2, ChevronDown, ChevronUp, Brain } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export function WeeklyReport() {
    const supabase = createClient()
    const [report, setReport] = useState('')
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

            const sevenDaysAgo = new Date()
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
            const startStr = sevenDaysAgo.toLocaleDateString('en-CA')

            const { data: logs } = await supabase
                .from('logs')
                .select('log_date, status, schedules(supplements(name))')
                .eq('user_id', user.id)
                .gte('log_date', startStr)

            const { data: scores } = await supabase
                .from('subjective_scores')
                .select('record_date, energy_score, focus_score, sleep_score')
                .eq('user_id', user.id)
                .gte('record_date', startStr)

            const prompt = `Summarize this user's last 7 days of supplement logs and check-in scores in plain text (no emojis).

Logs from last 7 days: ${JSON.stringify(logs?.slice(0, 30) || [])}
Subjective scores: ${JSON.stringify(scores || [])}

Include:
1. Summary (1 sentence)
2. Adherence rate & most consistent items
3. One practical suggestion for next week

Keep it under 100 words.`

            const res = await fetch('/api/gemini', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt })
            })
            if (res.ok) {
                const data = await res.json()
                setReport(data.response || 'No summary generated.')
                setGenerated(true)
            } else {
                setReport('Unable to generate weekly summary right now.')
            }
        } catch (err) {
            console.error('Weekly report error:', err)
            setReport('Unable to generate weekly summary right now.')
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="w-full">
            <button
                onClick={generate}
                className="w-full flex items-center justify-between p-4 bg-[#FCF9F2] border border-[#2D4B3A]/14 rounded-2xl hover:bg-[#E4EBE0]/70 transition-colors cursor-pointer shadow-[0_6px_20px_rgba(45, 75, 58,0.05)]"
            >
                <div className="flex items-center space-x-2">
                    <Brain className="w-4 h-4 text-[#2D4B3A]" />
                    <span className="text-sm font-semibold text-[#2D4B3A]">Weekly Summary</span>
                </div>
                {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#2D4B3A]" />
                ) : isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#4A5D4D]" />
                ) : (
                    <ChevronDown className="w-4 h-4 text-[#4A5D4D]" />
                )}
            </button>

            <AnimatePresence>
                {isOpen && report && (
                    <motion.div
                        className="mt-2 bg-[#FCF9F2] border border-[#2D4B3A]/14 shadow-[0_6px_20px_rgba(45, 75, 58,0.06)] rounded-2xl p-4"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        <p className="text-xs text-[#2D4B3A] leading-relaxed whitespace-pre-wrap">{report}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
