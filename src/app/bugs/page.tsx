'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Bug, Check, Copy, Mail } from 'lucide-react'

const SUPPORT_EMAIL = 'support@suppsync.ai'

export default function BugsPage() {
    const [pagePath, setPagePath] = useState('')
    const [desc, setDesc] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    const buildBody = () => {
        const lines = [
            pagePath.trim() ? `Affected page: ${pagePath.trim()}` : 'Affected page: Not specified',
            '',
            'Description & steps to reproduce:',
            desc.trim(),
        ]
        return lines.join('\n')
    }

    const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
        '[SuppSync Bug Report]'
    )}&body=${encodeURIComponent(buildBody())}`

    const handleOpenEmail = (e: React.FormEvent) => {
        e.preventDefault()
        if (desc.trim().length < 10) {
            setError('Please describe the issue in at least 10 characters.')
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
                <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-center">
                    <Bug className="w-5 h-5 text-rose-400" />
                </div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Report a Bug</h1>
                <p className="text-sm text-slate-400">
                    Prepare a bug report below to send directly to{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="text-slate-200 underline">
                        {SUPPORT_EMAIL}
                    </a>{' '}
                    via your email client.
                </p>
            </div>

            <form onSubmit={handleOpenEmail} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="bug-page" className="text-xs font-medium text-slate-300 block">
                        Affected Page or Route (optional)
                    </label>
                    <input
                        id="bug-page"
                        type="text"
                        value={pagePath}
                        onChange={(e) => setPagePath(e.target.value)}
                        placeholder="e.g. /dashboard or /routine"
                        className="w-full h-10 bg-slate-900/70 border border-white/10 focus:border-blue-500/50 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="bug-desc" className="text-xs font-medium text-slate-300 block">
                        Issue Description
                    </label>
                    <textarea
                        id="bug-desc"
                        value={desc}
                        onChange={(e) => setDesc(e.target.value)}
                        required
                        placeholder="Describe what happened, expected behavior, and steps to reproduce..."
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
