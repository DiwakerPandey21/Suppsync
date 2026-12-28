'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Copy, Lightbulb, Mail } from 'lucide-react'

const SUPPORT_EMAIL = 'support@suppsync.ai'

export default function FeaturesPage() {
    const [title, setTitle] = useState('')
    const [desc, setDesc] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    const buildBody = () => {
        const lines = [
            title.trim() ? `Feature idea: ${title.trim()}` : 'Feature idea: General suggestion',
            '',
            'Details & use case:',
            desc.trim(),
        ]
        return lines.join('\n')
    }

    const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
        `[SuppSync Feature Request] ${title.trim() || 'Suggestion'}`
    )}&body=${encodeURIComponent(buildBody())}`

    const handleOpenEmail = (e: React.FormEvent) => {
        e.preventDefault()
        if (desc.trim().length < 10) {
            setError('Please describe your suggestion in at least 10 characters.')
            return
        }
        setError(null)
        window.location.href = mailtoHref
    }

    const handleCopy = () => {
        if (desc.trim().length < 10) {
            setError('Please enter at least 10 characters before copying.')
            return
        }
        setError(null)
        if (navigator.clipboard) {
            navigator.clipboard.writeText(buildBody())
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    }

    return (
        <div className="max-w-lg mx-auto px-6 py-12 space-y-8 text-slate-300">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="w-10 h-10 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-center">
                    <Lightbulb className="w-5 h-5 text-amber-400" />
                </div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Request a Feature</h1>
                <p className="text-sm text-slate-400">
                    Draft your idea below and send it directly to{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="text-slate-200 underline">
                        {SUPPORT_EMAIL}
                    </a>
                    .
                </p>
            </div>

            <form onSubmit={handleOpenEmail} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="feature-title" className="text-xs font-medium text-slate-300 block">
                        Feature Summary (optional)
                    </label>
                    <input
                        id="feature-title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Export weekly adherence as CSV"
                        className="w-full h-10 bg-slate-900/70 border border-white/10 focus:border-blue-500/50 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="feature-desc" className="text-xs font-medium text-slate-300 block">
                        Description & Use Case
                    </label>
                    <textarea
                        id="feature-desc"
                        value={desc}
                        onChange={(e) => setDesc(e.target.value)}
                        required
                        placeholder="Describe what you would like to see and how it helps your routine..."
                        className="w-full bg-slate-900/70 border border-white/10 focus:border-blue-500/50 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 focus:outline-none min-h-[130px]"
                    />
                </div>

                {error && (
                    <p className="text-xs text-rose-400" role="alert">
                        {error}
                    </p>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <button
                        type="submit"
                        className="flex-1 h-10 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <Mail className="w-4 h-4" />
                        <span>Open in Email Client</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="h-10 px-4 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-200 font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        <span>{copied ? 'Copied' : 'Copy Details'}</span>
                    </button>
                </div>
            </form>
        </div>
    )
}
