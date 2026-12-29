import Link from 'next/link'
import { ArrowLeft, Compass, Sparkles } from 'lucide-react'
import { HavenShell } from '@/components/haven/haven-shell'
import { Card, Window } from '@/components/haven/haven-controls'
import { Footer } from '@/components/layout/footer'
import { PublicHeader } from '@/components/layout/public-header'

export default function NotFound() {
  return (
    <HavenShell roomImage="/haven/room.webp">
      <div className="w-full min-w-0 flex flex-col gap-5">
        <PublicHeader />

        <Window strong className="py-10 sm:py-14">
          <div className="mx-auto w-full max-w-lg">
            <Card className="p-6 sm:p-8 text-center space-y-6">
              <div className="flex justify-center">
                <span className="hv-chip text-[#8ef0d6]">
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>404 · Page not found</span>
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  We couldn&apos;t find that page
                </h1>
                <p className="text-sm text-white/82 leading-relaxed">
                  The route you requested does not exist or may have moved. Head back home or open the interactive demo to continue.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-white hover:bg-[#e3fbb0] text-[#1b1d19] text-sm font-semibold transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back to home</span>
                </Link>
                <Link
                  href="/demo"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full border border-white/24 bg-white/10 hover:bg-white/18 text-white text-sm font-semibold transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#7ee8d0]" aria-hidden="true" />
                  <span>Try interactive demo</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-white/14 flex flex-wrap items-center justify-center gap-4 text-xs text-white/80">
                <Link href="/features" className="hover:text-[#e3fbb0] transition-colors">
                  Features
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/docs" className="hover:text-[#e3fbb0] transition-colors">
                  Documentation
                </Link>
                <span aria-hidden="true">·</span>
                <Link href="/login" className="hover:text-[#e3fbb0] transition-colors">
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
