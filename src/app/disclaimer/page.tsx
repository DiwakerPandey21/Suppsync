'use client'

import React from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft } from 'lucide-react'

export default function DisclaimerPage() {
    return (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8 text-[#2D4B3A]">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5D4D] hover:text-[#2D4B3A] transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-[#D5DFCE]/65 border border-[#2D4B3A]/25 px-3 py-1 rounded-full">
                    <AlertTriangle className="w-3.5 h-3.5 text-[#7D2A1B]" />
                    <span className="text-xs font-semibold text-[#1A2E23]">Medical Disclaimer</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#2D4B3A] tracking-tight">Medical Disclaimer</h1>
                <p className="text-sm text-[#4A5D4D]">Important information for all users</p>
            </div>

            <div className="space-y-6 text-xs text-[#4A5D4D] leading-relaxed">
                <div className="space-y-3 p-5 bg-[#D5DFCE]/55 border border-[#2D4B3A]/25 rounded-2xl">
                    <h2 className="text-sm font-semibold text-[#1A2E23] flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#7D2A1B] shrink-0" />
                        <span>Not Medical Advice</span>
                    </h2>
                    <p className="text-[#1A2E23] leading-relaxed">
                        SuppSync is not a healthcare provider, medical clinic, or diagnostic laboratory. All tracking charts, reference notes, and automated summaries are provided strictly for personal organization and informational purposes.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FCF9F2] border border-[#2D4B3A]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#2D4B3A]">1. No Clinical Diagnosis</h2>
                    <p>
                        Biomarker logs and trend visualizations inside SuppSync do not constitute medical diagnoses, prescriptions, or clinical treatment plans. Never disregard or delay professional medical advice because of information viewed in the app.
                    </p>
                </div>

                <div className="space-y-2 p-5 bg-[#FCF9F2] border border-[#2D4B3A]/14 rounded-2xl shadow-xs">
                    <h2 className="text-sm font-semibold text-[#2D4B3A]">2. Consult a Qualified Clinician</h2>
                    <p>
                        Always consult a physician, pharmacist, or qualified healthcare specialist before starting, stopping, or changing any supplement dosage, especially if you have existing medical conditions or take prescription medications.
                    </p>
                </div>
            </div>
        </div>
    )
}
