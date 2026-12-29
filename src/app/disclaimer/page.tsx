'use client'

import React from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { Card, Window } from '@/components/haven/haven-controls'

export default function DisclaimerPage() {
    return (
        <Window strong>
            <div className="max-w-2xl mx-auto px-2 sm:px-4 py-6 sm:py-8 space-y-7 text-white">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80 hover:text-[#e3fbb0] transition-colors"
                >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to SuppSync</span>
                </Link>

                <div className="space-y-3">
                    <div className="hv-chip border border-[#ffd0ca]/35 bg-[#e56b5e]/20 text-[#ffd0ca]">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Medical disclaimer</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Medical Disclaimer</h1>
                    <p className="text-sm text-white/82">Important information for all users</p>
                </div>

                <div className="space-y-4 text-xs text-white/82 leading-relaxed">
                    <Card index={0} className="space-y-3 border-[#ffd0ca]/30 bg-[#e56b5e]/15">
                        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-[#ffd0ca] shrink-0" aria-hidden="true" />
                            <span>Not Medical Advice</span>
                        </h2>
                        <p className="text-white leading-relaxed">
                            SuppSync is not a healthcare provider, medical clinic, or diagnostic laboratory. All tracking charts, reference notes, and automated summaries are provided strictly for personal organization and informational purposes.
                        </p>
                    </Card>

                    <Card index={1} className="space-y-2">
                        <h2 className="text-sm font-semibold text-white">1. No Clinical Diagnosis</h2>
                        <p>
                            Biomarker logs and trend visualizations inside SuppSync do not constitute medical diagnoses, prescriptions, or clinical treatment plans. Never disregard or delay professional medical advice because of information viewed in the app.
                        </p>
                    </Card>

                    <Card index={2} className="space-y-2">
                        <h2 className="text-sm font-semibold text-white">2. Consult a Qualified Clinician</h2>
                        <p>
                            Always consult a physician, pharmacist, or qualified healthcare specialist before starting, stopping, or changing any supplement dosage, especially if you have existing medical conditions, are pregnant or nursing, or take prescription medications. Seek urgent care for emergency symptoms.
                        </p>
                    </Card>
                </div>
            </div>
        </Window>
    )
}
