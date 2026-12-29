'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, RotateCcw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageContainer } from '@/components/ui/page-container'
import { SectionCard } from '@/components/ui/section-card'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Route error boundary caught:', error)
  }, [error])

  return (
    <PageContainer className="min-h-[70vh] flex items-center justify-center py-12">
      <div role="alert" aria-labelledby="route-error-heading" className="w-full max-w-lg">
        <SectionCard padding="lg" className="text-center space-y-6">
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFE2D6] border border-[#9A3422]/30 px-3 py-1 text-xs font-bold text-[#7D2A1B]">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unexpected Error</span>
            </span>
          </div>

          <div className="space-y-2">
            <h1
              id="route-error-heading"
              className="text-2xl sm:text-3xl font-black tracking-tight text-[#2D4B3A]"
            >
              Something went wrong loading this view
            </h1>
            <p className="text-sm text-[#4A5D4D] leading-relaxed">
              An unexpected error interrupted rendering. You can try loading this page again or return to the home page.
            </p>
            {error?.digest ? (
              <p className="text-xs font-mono text-[#4A5D4D] pt-1">
                Reference: {error.digest}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
            <Button
              type="button"
              onClick={() => reset()}
              className="h-11 px-5 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Try again</span>
            </Button>

            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-[rgba(45, 75, 58,0.45)] bg-[#F6F1E5] hover:bg-[#E4EBE0] text-[#2D4B3A] text-sm font-semibold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </div>

          <div className="pt-2 border-t border-[#2D4B3A]/12 flex items-center justify-center gap-4 text-xs text-[#4A5D4D]">
            <Link
              href="/demo"
              className="inline-flex items-center gap-1 hover:text-[#2D4B3A] transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#445642]" aria-hidden="true" />
              <span>Interactive Demo</span>
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/bugs" className="hover:text-[#2D4B3A] transition-colors">
              Report an Issue
            </Link>
          </div>
        </SectionCard>
      </div>
    </PageContainer>
  )
}
