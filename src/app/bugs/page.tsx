'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Bug, Check, Copy, Mail } from 'lucide-react'

import { Window } from '@/components/haven/haven-controls'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || ''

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

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        if (!supportEmail) {
            void handleCopy()
            return
        }
        if (desc.trim().length < 10) {
            setError('Please describe the issue in at least 10 characters.')
            return
        }
        setError(null)
        const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent(
            '[SuppSync Bug Report]'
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
                    eyebrow="Diagnostics & support"
                    title="Report a Bug"
                    subtitle={
                        supportEmail ? (
                            <>
                                Prepare a bug report below to send directly to{' '}
                                <a
                                    href={`mailto:${supportEmail}`}
                                    className="font-medium text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2"
                                >
                                    {supportEmail}
                                </a>{' '}
                                via your email client.
                            </>
                        ) : (
                            'Prepare a structured bug report below and copy the formatted details for troubleshooting.'
                        )
                    }
                />

                <SectionCard
                    title="Issue Details"
                    subtitle="Include the route and reproduction steps so we can trace the issue quickly."
                    icon={<Bug className="w-4 h-4 text-[var(--hv-destructive-text)]" aria-hidden="true" />}
                >
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label htmlFor="bug-page" className="text-xs font-medium text-[var(--hv-text)] block">
                                Affected Page or Route (optional)
                            </label>
                            <Input
                                id="bug-page"
                                type="text"
                                value={pagePath}
                                onChange={(e) => setPagePath(e.target.value)}
                                placeholder="e.g. /dashboard or /routine"
                                className="h-10"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="bug-desc" className="text-xs font-medium text-[var(--hv-text)] block">
                                Issue Description
                            </label>
                            <textarea
                                id="bug-desc"
                                value={desc}
                                onChange={(e) => setDesc(e.target.value)}
                                required
                                placeholder="Describe what happened, expected behavior, and steps to reproduce..."
                                className="w-full rounded-[var(--radius-card)] border border-[var(--hv-input-border)] bg-[var(--hv-input-bg)] p-3.5 text-sm text-[var(--hv-text)] placeholder:text-[var(--hv-mute)] min-h-[130px] shadow-xs outline-none focus-visible:border-[var(--hv-ring)] focus-visible:bg-[var(--hv-card-hover)] focus-visible:ring-[3px] focus-visible:ring-[var(--hv-ring)]/35"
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
                                <span>{copied ? 'Copied' : 'Copy Details'}</span>
                            </Button>
                        </div>
                    </form>
                </SectionCard>
            </PageContainer>
        </Window>
    )
}
