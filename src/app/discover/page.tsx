import Link from 'next/link'
import { createClient } from '@/utils/supabase/server'
import { seedProtocols } from '@/app/discover/actions'
import { ProtocolCard } from '@/components/discover/protocol-card'
import { CreateProtocolDialog } from '@/components/discover/create-protocol-dialog'
import { Card, Window } from '@/components/haven/haven-controls'
import { Layers } from 'lucide-react'

export const revalidate = 60

export default async function DiscoverPage() {
    const supabase = await createClient()

    const { count } = await supabase.from('protocols').select('*', { count: 'exact', head: true })
    if (count === 0) {
        await seedProtocols()
    }

    const { data: protocols } = await supabase
        .from('protocols')
        .select('*')
        .order('created_at', { ascending: true })

    return (
        <Window strong>
            <div className="max-w-3xl mx-auto px-1 sm:px-3 py-4 sm:py-6 space-y-6 text-[var(--hv-text)]">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--hv-text)] tracking-tight">Discover</h1>
                        <p className="text-[var(--hv-mute)] text-sm mt-1">
                            Browse and adopt curated supplement protocols.
                        </p>
                    </div>
                </div>

                <div>
                    <CreateProtocolDialog />
                </div>

                <div className="space-y-4">
                    {protocols && protocols.length > 0 ? (
                        protocols.map((protocol) => <ProtocolCard key={protocol.id} protocol={protocol} />)
                    ) : (
                        <Card className="p-10 text-center space-y-2">
                            <Layers className="w-8 h-8 text-[var(--hv-accent-ink)] mx-auto" aria-hidden="true" />
                            <h2 className="text-sm font-semibold text-[var(--hv-text)]">No Protocols Available</h2>
                            <p className="text-xs text-[var(--hv-mute)] max-w-sm mx-auto">
                                Sign in to browse community protocols or create your own template above.
                            </p>
                        </Card>
                    )}
                </div>

                <p className="text-xs text-[var(--hv-mute)] text-center pt-2">
                    Informational protocols only — not medical advice.{' '}
                    <Link href="/disclaimer" className="text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2">
                        Read medical disclaimer
                    </Link>
                </p>
            </div>
        </Window>
    )
}
