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

    const handleCopy = async () => {
        if (desc.trim().length < 10) {
            setError('Please enter at least 10 characters before copying.')
            return
        }
        setError(null)
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(buildBody())
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
            }
        } catch {
            // Clipboard unavailable or permission denied
        }
    }

    return (
        <div className="max-w-lg mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8 text-[#7B1928]">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B313C] hover:text-[#7B1928] transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <div className="space-y-3">
                <div className="w-10 h-10 bg-[#F3DDD4] border border-[#A82117]/25 rounded-xl flex items-center justify-center">
                    <Bug className="w-5 h-5 text-[#A82117]" />
                </div>
                <h1 className="text-2xl font-bold text-[#7B1928] tracking-tight">Report a Bug</h1>
                <p className="text-sm text-[#8B313C]">
                    Prepare a bug report below to send directly to{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-[#A82117] hover:text-[#7B1928] underline underline-offset-2">
                        {SUPPORT_EMAIL}
                    </a>{' '}
                    via your email client.
                </p>
            </div>

            <form onSubmit={handleOpenEmail} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="bug-page" className="text-xs font-medium text-[#7B1928] block">
                        Affected Page or Route (optional)
                    </label>
                    <input
                        id="bug-page"
                        type="text"
                        value={pagePath}
                        onChange={(e) => setPagePath(e.target.value)}
                        placeholder="e.g. /dashboard or /routine"
                        className="w-full h-10 bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] focus:ring-2 focus:ring-[#CF2D20]/25 rounded-xl px-3.5 text-sm text-[#7B1928] placeholder-[#8B313C] focus:outline-none [color-scheme:light]"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="bug-desc" className="text-xs font-medium text-[#7B1928] block">
                        Issue Description
                    </label>
                    <textarea
                        id="bug-desc"
                        value={desc}
                        onChange={(e) => setDesc(e.target.value)}
                        required
                        placeholder="Describe what happened, expected behavior, and steps to reproduce..."
                        className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] focus:ring-2 focus:ring-[#CF2D20]/25 rounded-xl p-3.5 text-sm text-[#7B1928] placeholder-[#8B313C] focus:outline-none min-h-[130px] [color-scheme:light]"
                    />
                </div>

                {error && (
                    <p className="text-xs font-medium text-[#A82117]" role="alert">
                        {error}
                    </p>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <button
                        type="submit"
                        className="flex-1 h-10 bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <Mail className="w-4 h-4" />
                        <span>Open in Email Client</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="h-10 px-4 bg-[#FBF5EE] hover:bg-[#E5F9FC] border border-[rgba(123,25,40,0.55)] text-[#7B1928] font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                        {copied ? <Check className="w-4 h-4 text-[#1B6B78]" /> : <Copy className="w-4 h-4" />}
                        <span>{copied ? 'Copied' : 'Copy Details'}</span>
                    </button>
                </div>
            </form>
        </div>
    )
}
