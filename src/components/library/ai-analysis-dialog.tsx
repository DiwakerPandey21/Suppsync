'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sparkles, Loader2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { ScrollArea } from '@/components/ui/scroll-area'

interface AiAnalysisDialogProps {
    supplements: Array<{ id?: string; name: string; brand?: string; form?: string; category?: string }>
}

export function AiAnalysisDialog({ supplements }: AiAnalysisDialogProps) {
    const [open, setOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [analysis, setAnalysis] = useState<string | null>(null)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)
    const [goals, setGoals] = useState('Muscle Hypertrophy and Recovery')

    const analyzeStack = async () => {
        setIsLoading(true)
        setAnalysis(null)
        setErrorMsg(null)

        try {
            const response = await fetch('/api/analyze-stack', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ supplements, goals }),
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || 'Failed to analyze stack')
            }

            setAnalysis(data.result || 'No analysis returned.')
        } catch (error: unknown) {
            console.error(error)
            setErrorMsg('An error occurred while analyzing your stack. Please try again later.')
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    size="sm"
                    variant="mint"
                    className="h-9 px-3.5 font-semibold"
                    disabled={supplements.length === 0}
                >
                    <Sparkles className="w-4 h-4 mr-1.5" />
                    AI Stack Analysis
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] h-[80vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center">
                        <Sparkles className="w-5 h-5 mr-2 text-[#e3fbb0]" />
                        SuppSync AI Analysis
                    </DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-hidden flex flex-col mt-3">
                    {!analysis && !isLoading ? (
                        <div className="flex flex-col items-center justify-center h-full text-center space-y-5 px-2">
                            <div className="w-16 h-16 rounded-full bg-[#3cc4b4]/20 border border-[#7ee8d0]/30 flex items-center justify-center">
                                <Sparkles className="w-8 h-8 text-[#7ee8d0]" />
                            </div>
                            <div className="space-y-2 max-w-sm">
                                <h3 className="font-semibold text-lg text-white">Analyze Your Stack</h3>
                                <p className="text-sm text-white/82">
                                    Review the {supplements.length} supplements in your library for potential interactions, optimal timings, and missing staples based on your goals.
                                </p>
                            </div>

                            <div className="w-full max-w-xs space-y-2 text-left">
                                <label
                                    htmlFor="ai-goal-input"
                                    className="text-xs text-white/85 font-semibold block"
                                >
                                    Primary Goal
                                </label>
                                <Input
                                    id="ai-goal-input"
                                    value={goals}
                                    onChange={(e) => setGoals(e.target.value)}
                                    placeholder="e.g. Muscle Hypertrophy"
                                />
                            </div>

                            {errorMsg && (
                                <div
                                    role="alert"
                                    className="w-full max-w-xs p-3 bg-[#e56b5e]/16 border border-[#ffd0ca]/35 rounded-2xl text-[#ffd0ca] text-xs font-semibold"
                                >
                                    {errorMsg}
                                </div>
                            )}

                            <Button
                                onClick={analyzeStack}
                                className="w-full max-w-xs mt-2"
                            >
                                Generate Report
                            </Button>

                            <p className="text-[11px] text-white/75">
                                Informational only, not medical advice.{' '}
                                <Link href="/disclaimer" className="text-[#7ee8d0] underline underline-offset-2 hover:text-[#e3fbb0]">
                                    Read health disclaimer
                                </Link>
                            </p>
                        </div>
                    ) : isLoading ? (
                        <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                            <Loader2 className="w-10 h-10 text-[#7ee8d0] animate-spin" />
                            <p className="text-white/82 text-sm font-medium animate-pulse">
                                Analyzing interactions and timings...
                            </p>
                        </div>
                    ) : (
                        <ScrollArea className="flex-1 pr-4">
                            <div className="prose prose-invert max-w-none text-sm leading-relaxed text-white/90 prose-headings:text-white prose-p:text-white/90 prose-li:text-white/90 prose-a:text-[#7ee8d0] prose-strong:text-white pb-6">
                                <ReactMarkdown>{analysis || ''}</ReactMarkdown>
                            </div>
                        </ScrollArea>
                    )}
                </div>

                {analysis && !isLoading && (
                    <div className="pt-4 border-t border-white/14 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-[11px] text-white/75">
                            Not medical advice.{' '}
                            <Link href="/disclaimer" className="text-[#7ee8d0] underline underline-offset-2 hover:text-[#e3fbb0]">
                                Health disclaimer
                            </Link>
                        </p>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setAnalysis(null)
                                setErrorMsg(null)
                            }}
                        >
                            Start New Analysis
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
