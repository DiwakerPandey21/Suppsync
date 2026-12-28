'use client'

import React from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft } from 'lucide-react'

export default function DisclaimerPage() {
    return (
        <div className="max-w-2xl mx-auto px-6 py-12 space-y-8 text-slate-300">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-full">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-xs font-semibold text-amber-300">Medical Disclaimer</span>
                </div>
                <h1 className="text-3xl font-bold text-white tracking-tight">Medical Disclaimer</h1>
                <p className="text-sm text-slate-400">Important information for all users</p>
            </div>

            <div className="space-y-6 text-xs text-slate-400 leading-relaxed">
                <div className="space-y-3 p-5 bg-amber-500/10 border border-amber-500/20 rounded-2xl">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Not Medical Advice</span>
                    </h2>
                    <p className="text-slate-200 leading-relaxed">
                        SuppSync is not a healthcare provider, medical clinic, or diagnostic laboratory. All tracking charts, reference notes, and automated summaries are provided strictly for personal organization and informational purposes.
                    </p>
                </div>

                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">1. No Clinical Diagnosis</h2>
                    <p>
                        Biomarker logs and trend visualizations inside SuppSync do not constitute medical diagnoses, prescriptions, or clinical treatment plans. Never disregard or delay professional medical advice because of information viewed in the app.
                    </p>
                </div>

                <div className="space-y-2">
                    <h2 className="text-sm font-semibold text-white">2. Consult a Qualified Clinician</h2>
                    <p>
                        Always consult a physician, pharmacist, or qualified healthcare specialist before starting, stopping, or changing any supplement dosage, especially if you have existing medical conditions or take prescription medications.
                    </p>
                </div>
            </div>
        </div>
    )
}
