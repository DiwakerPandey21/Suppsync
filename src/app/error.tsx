'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, RotateCcw, Sparkles } from 'lucide-react'
import { HavenShell } from '@/components/haven/haven-shell'
import { Card, Window } from '@/components/haven/haven-controls'
import { Footer } from '@/components/layout/footer'
import { PublicHeader } from '@/components/layout/public-header'
import { Button } from '@/components/ui/button'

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
    <HavenShell roomImage="/haven/room.webp">
      <div className="w-full min-w-0 flex flex-col gap-5">
        <PublicHeader />

        <Window strong className="py-10 sm:py-14">
          <div role="alert" aria-labelledby="route-error-heading" className="mx-auto w-full max-w-lg">
            <Card className="p-6 sm:p-8 text-center space-y-6">
              <div className="flex justify-center">
                <span className="hv-chip border border-[#ffd0ca]/35 bg-[#e56b5e]/20 text-[#ffd0ca]">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unexpected error</span>
                </span>
              </div>

              <div className="space-y-2">
                <h1
                  id="route-error-heading"
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                >
                  Something went wrong loading this view
                </h1>
                <p className="text-sm text-white/82 leading-relaxed">
                  An unexpected error interrupted rendering. You can try loading this page again or return to the home page.
                </p>
                {error?.digest ? (
                  <p className="text-xs font-mono text-white/75 pt-1">
                    Reference: {error.digest}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <Button
                  type="button"
                  onClick={() => reset()}
                  className="h-11 px-5 text-sm font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Try again</span>
                </Button>

                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full border border-white/24 bg-white/10 hover:bg-white/18 text-white text-sm font-semibold transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back to home</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-white/14 flex flex-wrap items-center justify-center gap-4 text-xs text-white/80">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-1 hover:text-[#e3fbb0] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#7ee8d0]" aria-hidden="true" />
                  <span>Interactive demo</span>
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/bugs" className="hover:text-[#e3fbb0] transition-colors">
                  Report an issue
                </Link>
              </div>
            </Card>
          </div>
        </Window>

        <Footer />
      </div>
    </HavenShell>
  )
}
