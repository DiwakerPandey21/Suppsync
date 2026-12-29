'use client'

import { useState } from 'react'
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
                    variant="outline"
                    className="bg-[#E4EBE0] hover:bg-[#D5DFCE]/60 text-[#2D4B3A] border border-[rgba(45, 75, 58,0.32)] rounded-xl h-9 px-3.5 font-semibold shadow-xs"
                    disabled={supplements.length === 0}
                >
                    <Sparkles className="w-4 h-4 mr-1.5 text-[#2D4B3A]" />
                    AI Stack Analysis
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] h-[80vh] flex flex-col bg-[#FCF9F2] border-[rgba(45, 75, 58,0.25)] text-[#2D4B3A]">
                <DialogHeader>
                    <DialogTitle className="flex items-center text-[#2D4B3A] font-bold">
                        <Sparkles className="w-5 h-5 mr-2 text-[#9A3422]" />
                        SuppSync AI Analysis
                    </DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-hidden flex flex-col mt-3">
                    {!analysis && !isLoading ? (
                        <div className="flex flex-col items-center justify-center h-full text-center space-y-5 px-2">
                            <div className="w-16 h-16 rounded-full bg-[#E4EBE0] border border-[#445642]/25 flex items-center justify-center">
                                <Sparkles className="w-8 h-8 text-[#2D4B3A]" />
                            </div>
                            <div className="space-y-2 max-w-sm">
                                <h3 className="font-bold text-lg text-[#1A2E23]">Analyze Your Stack</h3>
                                <p className="text-sm text-[#4A5D4D]">
                                    Our AI will review the {supplements.length} supplements in your library for potential interactions, optimal timings, and missing staples based on your goals.
                                </p>
                            </div>

                            <div className="w-full max-w-xs space-y-2 text-left">
                                <label
                                    htmlFor="ai-goal-input"
                                    className="text-xs text-[#2D4B3A] uppercase tracking-wider font-semibold block"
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
                                    className="w-full max-w-xs p-3 bg-[#9A3422]/10 border border-[#9A3422]/30 rounded-xl text-[#7D2A1B] text-xs font-semibold"
                                >
                                    {errorMsg}
                                </div>
                            )}

                            <Button
                                onClick={analyzeStack}
                                className="bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] font-semibold w-full max-w-xs mt-2"
                            >
                                Generate Report
                            </Button>
                        </div>
                    ) : isLoading ? (
                        <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                            <Loader2 className="w-10 h-10 text-[#9A3422] animate-spin" />
                            <p className="text-[#4A5D4D] text-sm font-medium animate-pulse">
                                Analyzing chemical interactions and timings...
                            </p>
                        </div>
                    ) : (
                        <ScrollArea className="flex-1 pr-4">
                            <div className="prose max-w-none text-sm leading-relaxed text-[#2D4B3A] prose-headings:text-[#1A2E23] prose-p:text-[#2D4B3A] prose-li:text-[#2D4B3A] prose-a:text-[#7D2A1B] prose-strong:text-[#1A2E23] pb-6">
                                <ReactMarkdown>{analysis || ''}</ReactMarkdown>
                            </div>
                        </ScrollArea>
                    )}
                </div>

                {analysis && !isLoading && (
                    <div className="pt-4 border-t border-[rgba(45, 75, 58,0.16)] flex justify-end">
                        <Button
                            variant="outline"
                            className="border-[rgba(45, 75, 58,0.45)] bg-[#FCF9F2] text-[#2D4B3A] hover:bg-[#E4EBE0]"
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
