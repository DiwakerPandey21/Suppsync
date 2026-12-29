'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Copy, Handshake, Mail } from 'lucide-react'

import { Window } from '@/components/haven/haven-controls'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || ''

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

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!supportEmail) {
            void handleCopy()
            return
        }
        if (!validate()) return
        const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent(
            `[SuppSync Partnership] ${name.trim()}`
        )}&body=${encodeURIComponent(buildBody())}`
        window.location.href = mailtoHref
    }

    return (
        <Window strong>
            <PageContainer className="max-w-2xl space-y-6 text-[var(--hv-text)]">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--hv-mute)] hover:text-[var(--hv-accent-warm)] transition-colors"
                >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to SuppSync</span>
                </Link>

                <PageHeader
                    eyebrow="Collaborations"
                    title="Partnerships"
                    subtitle={
                        supportEmail ? (
                            <>
                                Interested in collaborating with SuppSync? Compose an inquiry to send directly to{' '}
                                <a
                                    href={`mailto:${supportEmail}`}
                                    className="font-medium text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2"
                                >
                                    {supportEmail}
                                </a>
                                .
                            </>
                        ) : (
                            'Interested in collaborating with SuppSync? Compose your partnership inquiry below and copy it to share.'
                        )
                    }
                />

                <SectionCard
                    title="Partnership Inquiry"
                    subtitle="Tell us about your team, research, or brand collaboration goals."
                    icon={<Handshake className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />}
                >
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label htmlFor="partner-name" className="text-xs font-medium text-[var(--hv-text)] block">
                                Contact Name
                            </label>
                            <Input
                                id="partner-name"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                placeholder="Your full name"
                                className="h-10"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="partner-email" className="text-xs font-medium text-[var(--hv-text)] block">
                                Email Address
                            </label>
                            <Input
                                id="partner-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                placeholder="you@company.com"
                                className="h-10"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="partner-pitch" className="text-xs font-medium text-[var(--hv-text)] block">
                                Inquiry Details
                            </label>
                            <textarea
                                id="partner-pitch"
                                value={pitch}
                                onChange={(e) => setPitch(e.target.value)}
                                required
                                placeholder="Share how you would like to collaborate..."
                                className="w-full rounded-[var(--radius-card)] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] p-3.5 text-sm text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] min-h-[120px] shadow-xs outline-none focus-visible:border-[var(--hv-ring)] focus-visible:bg-[var(--hv-card-hover)] focus-visible:ring-[3px] focus-visible:ring-[var(--hv-ring)]/35"
                            />
                        </div>

                        {error && (
                            <p className="text-xs font-medium text-[var(--hv-destructive-text)]" role="alert">
                                {error}
                            </p>
                        )}

                        <div className="flex flex-col sm:flex-row gap-3 pt-1">
                            {supportEmail && (
                                <Button type="submit" className="flex-1 h-10 text-xs font-semibold cursor-pointer">
                                    <Mail className="w-4 h-4" aria-hidden="true" />
                                    <span>Open in Email Client</span>
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant={supportEmail ? 'outline' : 'default'}
                                onClick={handleCopy}
                                className={supportEmail ? 'h-10 px-4 text-xs cursor-pointer' : 'flex-1 h-10 text-xs font-semibold cursor-pointer'}
                            >
                                {copied ? (
                                    <Check className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                                ) : (
                                    <Copy className="w-4 h-4" aria-hidden="true" />
                                )}
                                <span>{copied ? 'Copied' : 'Copy Inquiry'}</span>
                            </Button>
                        </div>
                    </form>
                </SectionCard>
            </PageContainer>
        </Window>
    )
}
