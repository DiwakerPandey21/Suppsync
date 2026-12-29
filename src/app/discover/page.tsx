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
        <div className="flex min-h-screen flex-col pt-8 pb-32 max-w-3xl mx-auto w-full">
            <div className="w-full flex justify-between items-end mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-[#2D4B3A] tracking-tight">Discover</h1>
                    <p className="text-[#4A5D4D] text-sm mt-1">
                        Browse and adopt curated supplement protocols.
                    </p>
                </div>
            </div>

            <div className="mb-6">
                <CreateProtocolDialog />
            </div>

            <div className="space-y-6">
                {protocols && protocols.length > 0 ? (
                    protocols.map((protocol) => <ProtocolCard key={protocol.id} protocol={protocol} />)
                ) : (
                    <div className="w-full bg-[#FCF9F2] border border-[#2D4B3A]/15 rounded-2xl p-10 text-center space-y-2 shadow-[0_6px_24px_rgba(45, 75, 58,0.06)]">
                        <Layers className="w-8 h-8 text-[#4A5D4D] mx-auto" />
                        <h2 className="text-sm font-semibold text-[#2D4B3A]">No Protocols Available</h2>
                        <p className="text-xs text-[#4A5D4D] max-w-sm mx-auto">
                            Sign in to browse community protocols or create your own template above.
                        </p>
                    </div>
                )}
            </div>

            <div className="mt-8 text-center">
                <p className="text-xs text-[#4A5D4D] font-medium">
                    Legal Disclaimer: These protocols are for educational purposes only and do not constitute medical advice.
                </p>
            </div>
        </div>
    )
}
