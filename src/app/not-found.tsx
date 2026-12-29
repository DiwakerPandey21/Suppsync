import Link from 'next/link'
import { ArrowLeft, Compass, Sparkles } from 'lucide-react'
import { HavenShell } from '@/components/haven/haven-shell'
import { Card, Window } from '@/components/haven/haven-controls'
import { Footer } from '@/components/layout/footer'
import { PublicHeader } from '@/components/layout/public-header'

export default function NotFound() {
  return (
    <HavenShell>
      <div className="w-full min-w-0 flex flex-col gap-5">
        <PublicHeader />

        <Window strong className="py-10 sm:py-14">
          <div className="mx-auto w-full max-w-lg">
            <Card className="p-6 sm:p-8 text-center space-y-6">
              <div className="flex justify-center">
                <span className="hv-chip text-[var(--hv-accent-ink)]">
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>404 · Page not found</span>
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--hv-text)]">
                  We couldn&apos;t find that page
                </h1>
                <p className="text-sm text-[var(--hv-mute)] leading-relaxed">
                  The route you requested does not exist or may have moved. Head back home or open the interactive demo to continue.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-[var(--hv-btn-bg)] hover:opacity-90 text-[var(--hv-btn-ink)] text-sm font-semibold transition-opacity"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back to home</span>
                </Link>
                <Link
                  href="/demo"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] text-[var(--hv-text)] text-sm font-semibold transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                  <span>Try interactive demo</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-[var(--hv-line)] flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--hv-mute)]">
                <Link href="/features" className="hover:text-[var(--hv-accent-warm)] transition-colors">
                  Features
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/docs" className="hover:text-[var(--hv-accent-warm)] transition-colors">
                  Documentation
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/login" className="hover:text-[var(--hv-accent-warm)] transition-colors">
                  Sign in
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
