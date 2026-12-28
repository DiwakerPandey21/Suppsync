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

    const handleCopy = async () => {
        if (!validate()) return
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
                <div className="w-10 h-10 bg-[#E5F9FC] border border-[#1B6B78]/25 rounded-xl flex items-center justify-center">
                    <Handshake className="w-5 h-5 text-[#1B6B78]" />
                </div>
                <h1 className="text-2xl font-bold text-[#7B1928] tracking-tight">Partnerships</h1>
                <p className="text-sm text-[#8B313C]">
                    Interested in collaborating with SuppSync? Compose an inquiry to send directly to{' '}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-[#A82117] hover:text-[#7B1928] underline underline-offset-2">
                        {SUPPORT_EMAIL}
                    </a>
                    .
                </p>
            </div>

            <form onSubmit={handleOpenEmail} className="space-y-4">
                <div className="space-y-1.5">
                    <label htmlFor="partner-name" className="text-xs font-medium text-[#7B1928] block">
                        Contact Name
                    </label>
                    <input
                        id="partner-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        placeholder="Your full name"
                        className="w-full h-10 bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] focus:ring-2 focus:ring-[#CF2D20]/25 rounded-xl px-3.5 text-sm text-[#7B1928] placeholder-[#8B313C] focus:outline-none [color-scheme:light]"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="partner-email" className="text-xs font-medium text-[#7B1928] block">
                        Email Address
                    </label>
                    <input
                        id="partner-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="you@company.com"
                        className="w-full h-10 bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] focus:ring-2 focus:ring-[#CF2D20]/25 rounded-xl px-3.5 text-sm text-[#7B1928] placeholder-[#8B313C] focus:outline-none [color-scheme:light]"
                    />
                </div>

                <div className="space-y-1.5">
                    <label htmlFor="partner-pitch" className="text-xs font-medium text-[#7B1928] block">
                        Inquiry Details
                    </label>
                    <textarea
                        id="partner-pitch"
                        value={pitch}
                        onChange={(e) => setPitch(e.target.value)}
                        required
                        placeholder="Share how you would like to collaborate..."
                        className="w-full bg-[#FFFFFF] border border-[rgba(123,25,40,0.55)] focus:border-[#CF2D20] focus:ring-2 focus:ring-[#CF2D20]/25 rounded-xl p-3.5 text-sm text-[#7B1928] placeholder-[#8B313C] focus:outline-none min-h-[120px] [color-scheme:light]"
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
                        <span>{copied ? 'Copied' : 'Copy Inquiry'}</span>
                    </button>
                </div>
            </form>
        </div>
    )
}
