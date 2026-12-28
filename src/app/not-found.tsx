import Link from 'next/link'
import { ArrowLeft, Compass, Sparkles } from 'lucide-react'
import { PageContainer } from '@/components/ui/page-container'
import { SectionCard } from '@/components/ui/section-card'

export default function NotFound() {
  return (
    <PageContainer className="min-h-[70vh] flex items-center justify-center py-12">
      <div className="w-full max-w-lg">
        <SectionCard padding="lg" className="text-center space-y-6">
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F9FC] border border-[#1B6B78]/25 px-3 py-1 text-xs font-bold text-[#1B6B78]">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>404 · Page Not Found</span>
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#7B1928]">
              We couldn&apos;t find that page
            </h1>
            <p className="text-sm text-[#8B313C] leading-relaxed">
              The route you requested does not exist or may have moved. Head back home or open the interactive demo to continue.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] text-sm font-semibold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl border border-[rgba(123,25,40,0.45)] bg-[#F8ECE1] hover:bg-[#E5F9FC] text-[#7B1928] text-sm font-semibold transition-colors"
            >
              <Sparkles className="w-4 h-4 text-[#1B6B78]" aria-hidden="true" />
              <span>Try Interactive Demo</span>
            </Link>
          </div>

          <div className="pt-2 border-t border-[#7B1928]/12 flex items-center justify-center gap-4 text-xs text-[#8B313C]">
            <Link href="/features" className="hover:text-[#7B1928] transition-colors">
              Features
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/docs" className="hover:text-[#7B1928] transition-colors">
              Documentation
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/login" className="hover:text-[#7B1928] transition-colors">
              Sign In
            </Link>
          </div>
        </SectionCard>
      </div>
    </PageContainer>
  )
}
