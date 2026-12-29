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
        color: 'from-[#2D4B3A] to-[#20372A]',
        iconColor: 'text-[#E4EBE0]',
        description: 'Organize your supplement stack, log daily doses, and monitor lab markers over time.',
    },
    {
        title: 'Build Your Stack',
        subtitle: 'Add your active supplements',
        icon: Pill,
        color: 'from-[#445642] to-[#134E58]',
        iconColor: 'text-[#E4EBE0]',
        description: 'Add your current supplements and schedules in the Library or explore Stack Builder.',
    },
    {
        title: 'Stay Consistent',
        subtitle: 'Optional dose reminders',
        icon: Bell,
        color: 'from-[#7D2A1B] to-[#2D4B3A]',
        iconColor: 'text-[#F6F1E5]',
        description: 'Enable browser notifications in Settings whenever you want daily dosing reminders.',
    },
    {
        title: 'Ready to Track',
        subtitle: 'Start logging your routine',
        icon: CheckCircle2,
        color: 'from-[#9A3422] to-[#7D2A1B]',
        iconColor: 'text-white',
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
                className="fixed inset-0 z-[90] flex items-center justify-center bg-[#1A2E23]/55 backdrop-blur-sm px-4 sm:px-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
            >
                <motion.div
                    key={step}
                    className="w-full max-w-sm bg-[#FCF9F2] border border-[#2D4B3A]/20 rounded-3xl p-6 sm:p-8 text-center shadow-2xl shadow-[#1A2E23]/20"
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
                                        ? 'w-8 bg-[#2D4B3A]'
                                        : i < step
                                        ? 'w-4 bg-[#7D2A1B]/60'
                                        : 'w-4 bg-[#D5DFCE]'
                                }`}
                            />
                        ))}
                    </div>

                    <div
                        className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${current.color} mx-auto mb-6 flex items-center justify-center shadow-lg shadow-[#2D4B3A]/15`}
                    >
                        <Icon className={`w-8 h-8 ${current.iconColor}`} />
                    </div>

                    <h2 className="text-xl font-bold text-[#2D4B3A] mb-1">{current.title}</h2>
                    <p className="text-sm text-[#7D2A1B] font-semibold mb-3">{current.subtitle}</p>
                    <p className="text-xs text-[#4A5D4D] leading-relaxed mb-8">{current.description}</p>

                    {step < STEPS.length - 1 ? (
                        <div className="flex space-x-3">
                            <Button
                                variant="outline"
                                className="flex-1 h-11 cursor-pointer"
                                onClick={finish}
                            >
                                Skip
                            </Button>
                            <Button
                                className="flex-1 bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] h-11 cursor-pointer"
                                onClick={() => setStep((s) => s + 1)}
                            >
                                Next <ArrowRight className="w-4 h-4 ml-1" />
                            </Button>
                        </div>
                    ) : (
                        <Button
                            className="w-full bg-[#9A3422] hover:bg-[#7D2A1B] text-white h-11 font-semibold cursor-pointer"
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
