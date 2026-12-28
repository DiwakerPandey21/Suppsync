'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, Copy, Lightbulb, Mail } from 'lucide-react'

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
        <PageContainer className="max-w-2xl space-y-6 text-foreground">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to SuppSync</span>
            </Link>

            <PageHeader
                eyebrow="Product Feedback"
                title="Request a Feature"
                subtitle={
                    supportEmail ? (
                        <>
                            Draft your idea below and send it directly to{' '}
                            <a
                                href={`mailto:${supportEmail}`}
                                className="font-medium text-[#A82117] hover:text-foreground underline underline-offset-2"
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
                icon={<Lightbulb className="w-4 h-4" />}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <label htmlFor="feature-title" className="text-xs font-medium text-foreground block">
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
                        <label htmlFor="feature-desc" className="text-xs font-medium text-foreground block">
                            Description & Use Case
                        </label>
                        <textarea
                            id="feature-desc"
                            value={desc}
                            onChange={(e) => setDesc(e.target.value)}
                            required
                            placeholder="Describe what you would like to see and how it helps your routine..."
                            className="w-full rounded-[var(--radius-control)] border border-input bg-[#FFFFFF] p-3.5 text-sm text-foreground placeholder:text-muted-foreground min-h-[130px] shadow-xs outline-none [color-scheme:light] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40"
                        />
                    </div>

                    {error && (
                        <p className="text-xs font-medium text-[#A82117]" role="alert">
                            {error}
                        </p>
                    )}

                    <div className="flex flex-col sm:flex-row gap-3 pt-1">
                        {supportEmail && (
                            <Button type="submit" className="flex-1 h-10 text-xs font-semibold">
                                <Mail className="w-4 h-4" />
                                <span>Open in Email Client</span>
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant={supportEmail ? 'outline' : 'default'}
                            onClick={handleCopy}
                            className={supportEmail ? 'h-10 px-4 text-xs' : 'flex-1 h-10 text-xs font-semibold'}
                        >
                            {copied ? (
                                <Check className={supportEmail ? 'w-4 h-4 text-[#1B6B78]' : 'w-4 h-4'} />
                            ) : (
                                <Copy className="w-4 h-4" />
                            )}
                            <span>{copied ? 'Copied' : 'Copy Details'}</span>
                        </Button>
                    </div>
                </form>
            </SectionCard>
        </PageContainer>
    )
}
