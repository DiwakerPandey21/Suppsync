'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Copy, Lightbulb, Mail } from 'lucide-react'

import { Window } from '@/components/haven/haven-controls'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/ui/page-container'
import { PageHeader } from '@/components/ui/page-header'
import { SectionCard } from '@/components/ui/section-card'

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || ''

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
            setError('Please describe your suggestion in at least 10 characters.')
            return
        }
        setError(null)
        const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent(
            `[SuppSync Feature Request] ${title.trim() || 'Suggestion'}`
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
                    eyebrow="Product feedback"
                    title="Request a Feature"
                    subtitle={
                        supportEmail ? (
                            <>
                                Draft your idea below and send it directly to{' '}
                                <a
                                    href={`mailto:${supportEmail}`}
                                    className="font-medium text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2"
                                >
                                    {supportEmail}
                                </a>
                                .
                            </>
                        ) : (
                            'Draft your feature idea below and copy the formatted summary to share with our team.'
                        )
                    }
                />

                <SectionCard
                    title="Feature Brief"
                    subtitle="Tell us what workflow or insight would help your routine most."
                    icon={<Lightbulb className="w-4 h-4" aria-hidden="true" />}
                >
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label htmlFor="feature-title" className="text-xs font-medium text-[var(--hv-text)] block">
                                Feature Summary (optional)
                            </label>
                            <Input
                                id="feature-title"
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g. Export weekly adherence as CSV"
                                className="h-10"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="feature-desc" className="text-xs font-medium text-[var(--hv-text)] block">
                                Description &amp; Use Case
                            </label>
                            <textarea
                                id="feature-desc"
                                value={desc}
                                onChange={(e) => setDesc(e.target.value)}
                                required
                                placeholder="Describe what you would like to see and how it helps your routine..."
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
