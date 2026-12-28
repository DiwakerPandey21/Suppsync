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
            }
        } catch (err) {
            console.error('Weekly report error:', err)
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="w-full">
            <button
                onClick={generate}
                className="w-full flex items-center justify-between p-4 bg-violet-500/5 border border-violet-500/20 rounded-2xl hover:bg-violet-500/10 transition-colors cursor-pointer"
            >
                <div className="flex items-center space-x-2">
                    <Brain className="w-4 h-4 text-violet-400" />
                    <span className="text-sm font-semibold text-white">Weekly Summary</span>
                </div>
                {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                ) : isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
            </button>

            <AnimatePresence>
                {isOpen && report && (
                    <motion.div
                        className="mt-2 bg-slate-900/70 border border-white/[0.08] rounded-2xl p-4"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{report}</p>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
