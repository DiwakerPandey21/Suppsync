'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Activity, ArrowRight, Pill, Bell, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createClient } from '@/utils/supabase/client'

const STEPS = [
    {
        title: 'Welcome to SuppSync',
        subtitle: 'Your daily supplement and routine tracker',
        icon: Activity,
        color: 'from-blue-600 to-cyan-600',
        description: 'Organize your supplement stack, log daily doses, and monitor lab markers over time.',
    },
    {
        title: 'Build Your Stack',
        subtitle: 'Add your active supplements',
        icon: Pill,
        color: 'from-emerald-600 to-teal-600',
        description: 'Add your current supplements and schedules in the Library or explore Stack Builder.',
    },
    {
        title: 'Stay Consistent',
        subtitle: 'Optional dose reminders',
        icon: Bell,
        color: 'from-amber-600 to-orange-600',
        description: 'Enable browser notifications in Settings whenever you want daily dosing reminders.',
    },
    {
        title: 'Ready to Track',
        subtitle: 'Start logging your routine',
        icon: CheckCircle2,
        color: 'from-emerald-600 to-green-600',
        description: 'Check off scheduled doses on your dashboard, track biomarkers, and review adherence.',
    },
]

export function OnboardingFlow() {
    const [show, setShow] = useState(false)
    const [step, setStep] = useState(0)

    useEffect(() => {
        let active = true
        if (typeof window === 'undefined') return
        const completed = localStorage.getItem('suppsync-onboarded')
        if (completed) return

        const supabase = createClient()
        supabase.auth.getUser().then(({ data: { user } }) => {
            if (active && user) {
                setShow(true)
            }
        })

        return () => {
            active = false
        }
    }, [])

    const finish = () => {
        localStorage.setItem('suppsync-onboarded', 'true')
        setShow(false)
    }

    if (!show) return null

    const current = STEPS[step]
    const Icon = current.icon

    return (
        <AnimatePresence>
            <motion.div
                className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-sm px-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
            >
                <motion.div
                    key={step}
                    className="w-full max-w-sm bg-[#0f172a] border border-white/10 rounded-3xl p-8 text-center shadow-2xl"
                    initial={{ opacity: 0, y: 20, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -20, scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                >
                    <div className="flex justify-center space-x-2 mb-8">
                        {STEPS.map((_, i) => (
                            <div
                                key={i}
                                className={`h-1.5 rounded-full transition-all duration-300 ${
                                    i === step
                                        ? 'w-8 bg-blue-500'
                                        : i < step
                                        ? 'w-4 bg-blue-500/40'
                                        : 'w-4 bg-slate-800'
                                }`}
                            />
                        ))}
                    </div>

                    <div
                        className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${current.color} mx-auto mb-6 flex items-center justify-center shadow-lg`}
                    >
                        <Icon className="w-8 h-8 text-white" />
                    </div>

                    <h2 className="text-xl font-bold text-white mb-1">{current.title}</h2>
                    <p className="text-sm text-blue-400 font-medium mb-3">{current.subtitle}</p>
                    <p className="text-xs text-slate-400 leading-relaxed mb-8">{current.description}</p>

                    {step < STEPS.length - 1 ? (
                        <div className="flex space-x-3">
                            <Button
                                variant="outline"
                                className="flex-1 border-slate-700 text-slate-300 hover:text-white h-11"
                                onClick={finish}
                            >
                                Skip
                            </Button>
                            <Button
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white h-11"
                                onClick={() => setStep((s) => s + 1)}
                            >
                                Next <ArrowRight className="w-4 h-4 ml-1" />
                            </Button>
                        </div>
                    ) : (
                        <Button
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-11 font-semibold"
                            onClick={finish}
                        >
                            Get Started
                        </Button>
                    )}
                </motion.div>
            </motion.div>
        </AnimatePresence>
    )
}
