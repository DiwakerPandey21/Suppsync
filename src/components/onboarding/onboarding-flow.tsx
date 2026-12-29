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
        description: 'Organize your supplement stack, log daily doses, and monitor lab markers over time.',
    },
    {
        title: 'Build Your Stack',
        subtitle: 'Add your active supplements',
        icon: Pill,
        description: 'Add your current supplements and schedules in the Library or explore Stack Builder.',
    },
    {
        title: 'Stay Consistent',
        subtitle: 'Optional dose reminders',
        icon: Bell,
        description: 'Enable browser notifications in Settings whenever you want daily dosing reminders.',
    },
    {
        title: 'Ready to Track',
        subtitle: 'Start logging your routine',
        icon: CheckCircle2,
        description: 'Check off scheduled doses on your dashboard, track biomarkers, and review adherence.',
    },
]

export function OnboardingFlow() {
    const [show, setShow] = useState(false)
    const [step, setStep] = useState(0)

    useEffect(() => {
        let active = true
        if (typeof window === 'undefined') return

        let completed: string | null = null
        try {
            completed = window.localStorage.getItem('suppsync-onboarded')
        } catch {
            return
        }
        if (completed) return

        const supabase = createClient()
        supabase.auth
            .getUser()
            .then(({ data: { user } }) => {
                if (active && user) {
                    setShow(true)
                }
            })
            .catch(() => {
                // Ignore transient auth check errors during onboarding probe
            })

        return () => {
            active = false
        }
    }, [])

    const finish = () => {
        try {
            window.localStorage.setItem('suppsync-onboarded', 'true')
        } catch {
            // Storage may be restricted in private browsing contexts
        }
        setShow(false)
    }

    if (!show) return null

    const current = STEPS[step]
    const Icon = current.icon

    return (
        <AnimatePresence>
            <motion.div
                className="fixed inset-0 z-[90] flex items-center justify-center bg-[var(--hv-overlay)] px-4 sm:px-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
            >
                <motion.div
                    key={step}
                    role="dialog"
                    aria-modal="true"
                    aria-label={current.title}
                    className="hv-glass hv-strong w-full max-w-sm rounded-[32px] p-6 sm:p-8 text-center text-[var(--hv-text)]"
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
                                        ? 'w-8 bg-[var(--hv-accent-ink)]'
                                        : i < step
                                        ? 'w-4 bg-[var(--hv-accent-warm)] opacity-75'
                                        : 'w-4 bg-[var(--hv-track)]'
                                }`}
                            />
                        ))}
                    </div>

                    <div
                        className="w-16 h-16 rounded-full mx-auto mb-6 flex items-center justify-center shadow-lg"
                        style={{ background: 'var(--hv-grad)' }}
                    >
                        <Icon className="w-8 h-8 text-[#1d3a35]" aria-hidden="true" />
                    </div>

                    <h2 className="text-xl font-bold text-[var(--hv-text)] mb-1">{current.title}</h2>
                    <p className="text-sm text-[var(--hv-accent-ink)] font-semibold mb-3">{current.subtitle}</p>
                    <p className="text-xs text-[var(--hv-mute)] leading-relaxed mb-8">{current.description}</p>

                    {step < STEPS.length - 1 ? (
                        <div className="flex space-x-3">
                            <Button
                                variant="outline"
                                className="flex-1 h-11 rounded-full cursor-pointer"
                                onClick={finish}
                            >
                                Skip
                            </Button>
                            <Button
                                className="flex-1 h-11 rounded-full cursor-pointer"
                                onClick={() => setStep((s) => s + 1)}
                            >
                                Next <ArrowRight className="w-4 h-4 ml-1" />
                            </Button>
                        </div>
                    ) : (
                        <Button
                            variant="mint"
                            className="w-full h-11 rounded-full font-semibold cursor-pointer"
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
