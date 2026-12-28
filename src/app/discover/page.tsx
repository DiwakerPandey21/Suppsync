import { createClient } from '@/utils/supabase/server'
import { seedProtocols } from '@/app/discover/actions'
import { ProtocolCard } from '@/components/discover/protocol-card'
import { CreateProtocolDialog } from '@/components/discover/create-protocol-dialog'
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
        <div className="flex min-h-screen flex-col pt-8 pb-32 px-4 max-w-3xl mx-auto">
            <div className="w-full flex justify-between items-end mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-white tracking-tight">Discover</h1>
                    <p className="text-slate-400 text-sm mt-1">Browse and adopt curated supplement protocols.</p>
                </div>
            </div>

            <div className="mb-6">
                <CreateProtocolDialog />
            </div>

            <div className="space-y-6">
                {protocols && protocols.length > 0 ? (
                    protocols.map((protocol) => <ProtocolCard key={protocol.id} protocol={protocol} />)
                ) : (
                    <div className="w-full bg-[#0f172a] border border-white/[0.08] rounded-2xl p-10 text-center space-y-2">
                        <Layers className="w-8 h-8 text-slate-500 mx-auto" />
                        <h2 className="text-sm font-semibold text-white">No Protocols Available</h2>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                            Sign in to browse community protocols or create your own template above.
                        </p>
                    </div>
                )}
            </div>

            <div className="mt-8 text-center px-4">
                <p className="text-xs text-slate-500 font-medium">
                    Legal Disclaimer: These protocols are for educational purposes only and do not constitute medical advice.
                </p>
            </div>
        </div>
    )
}
