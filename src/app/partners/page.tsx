'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Copy, Handshake, Mail } from 'lucide-react'

const SUPPORT_EMAIL = 'support@suppsync.ai'

export default function PartnersPage() {
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [pitch, setPitch] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    const validate = () => {
        if (!name.trim() || !email.trim() || pitch.trim().length < 10) {
            setError('Please provide your name, a valid email address, and at least 10 characters for your inquiry.')
            return false
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setError('Please enter a valid email address.')
            return false
        }
        setError(null)
        return true
    }

    const buildBody = () => {
        return [
            `Contact Name: ${name.trim()}`,
            `Reply Email: ${email.trim()}`,
            '',
            'Partnership Inquiry:',
            pitch.trim(),
        ].join('\n')
    }

    const handleOpenEmail = (e: React.FormEvent) => {
        e.preventDefault()
        if (!validate()) return
        const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
            `[SuppSync Partnership] ${name.trim()}`
        )}&body=${encodeURIComponent(buildBody())}`
        window.location.href = mailtoHref
    }

    const handleCopy = () => {
        if (!validate()) return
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
                <div className="w-10 h-10 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-center justify-center">
                    <Handshake className="w-5 h-5 text-blue-400" />
                </div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Partnerships</h1>
                <p className="text-sm text-slate-400">
                    Interested in collaborating with SuppSync? Compose an inquiry to send directly to{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="text-slate-200 underline">
                        {SUPPORT_EMAIL}
                    </a>
                    .
                </p>
            </div>

            <form onSubmit={handleOpenEmail} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="partner-name" className="text-xs font-medium text-slate-300 block">
                        Contact Name
                    </label>
                    <input
                        id="partner-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        placeholder="Your full name"
                        className="w-full h-10 bg-slate-900/70 border border-white/10 focus:border-blue-500/50 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="partner-email" className="text-xs font-medium text-slate-300 block">
                        Email Address
                    </label>
                    <input
                        id="partner-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="you@company.com"
                        className="w-full h-10 bg-slate-900/70 border border-white/10 focus:border-blue-500/50 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="partner-pitch" className="text-xs font-medium text-slate-300 block">
                        Inquiry Details
                    </label>
                    <textarea
                        id="partner-pitch"
                        value={pitch}
                        onChange={(e) => setPitch(e.target.value)}
                        required
                        placeholder="Share how you would like to collaborate..."
                        className="w-full bg-slate-900/70 border border-white/10 focus:border-blue-500/50 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 focus:outline-none min-h-[120px]"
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
                        <span>{copied ? 'Copied' : 'Copy Inquiry'}</span>
                    </button>
                </div>
            </form>
        </div>
    )
}
