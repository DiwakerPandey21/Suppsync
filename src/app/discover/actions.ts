'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { HAVEN_SUPPLEMENT_COLORS } from '@/lib/library-helpers'

const defaultProtocols = [
    {
        title: 'Huberman Sleep Cocktail',
        description:
            'Designed by Dr. Andrew Huberman to optimize the transition to sleep and sleep architecture. Take 30-60 minutes before bed.',
        author: 'Dr. Andrew Huberman',
        tags: ['sleep', 'recovery', 'huberman'],
        supplements: [
            {
                name: 'Magnesium Threonate',
                brand: '',
                category: 'Mineral',
                form: 'pill',
                color_hex: '#3cc4b4',
                dosage_amount: 145,
                dosage_unit: 'mg',
                frequency: 'daily',
                time_of_day: 'evening',
            },
            {
                name: 'Apigenin',
                brand: '',
                category: 'Extract',
                form: 'pill',
                color_hex: '#7ee8d0',
                dosage_amount: 50,
                dosage_unit: 'mg',
                frequency: 'daily',
                time_of_day: 'evening',
            },
            {
                name: 'L-Theanine',
                brand: '',
                category: 'Amino Acid',
                form: 'pill',
                color_hex: '#e3fbb0',
                dosage_amount: 200,
                dosage_unit: 'mg',
                frequency: 'daily',
                time_of_day: 'evening',
            },
        ],
    },
    {
        title: 'Attia Longevity & Heart Stack',
        description:
            "A foundational subset of Peter Attia's protocol focusing on cardiovascular health and lipid management.",
        author: 'Dr. Peter Attia',
        tags: ['longevity', 'heart', 'attia'],
        supplements: [
            {
                name: 'Omega-3 EPA/DHA',
                brand: '',
                category: 'Fatty Acid',
                form: 'pill',
                color_hex: '#8ef0d6',
                dosage_amount: 2,
                dosage_unit: 'g',
                frequency: 'daily',
                time_of_day: 'morning',
            },
            {
                name: 'Vitamin D3',
                brand: '',
                category: 'Vitamin',
                form: 'pill',
                color_hex: '#e3fbb0',
                dosage_amount: 5000,
                dosage_unit: 'IU',
                frequency: 'daily',
                time_of_day: 'morning',
            },
            {
                name: 'Magnesium Glycinate',
                brand: '',
                category: 'Mineral',
                form: 'pill',
                color_hex: '#3cc4b4',
                dosage_amount: 400,
                dosage_unit: 'mg',
                frequency: 'daily',
                time_of_day: 'evening',
            },
        ],
    },
    {
        title: 'Blueprint Morning Routine',
        description:
            "Bryan Johnson's core morning longevity mix designed to optimize aging markers.",
        author: 'Bryan Johnson',
        tags: ['blueprint', 'longevity', 'energy'],
        supplements: [
            {
                name: 'Ashwagandha',
                brand: '',
                category: 'Herb',
                form: 'pill',
                color_hex: '#9fb8ad',
                dosage_amount: 600,
                dosage_unit: 'mg',
                frequency: 'daily',
                time_of_day: 'morning',
            },
            {
                name: 'NR (Nicotinamide Riboside)',
                brand: '',
                category: 'NAD+ precursor',
                form: 'pill',
                color_hex: '#7ee8d0',
                dosage_amount: 300,
                dosage_unit: 'mg',
                frequency: 'daily',
                time_of_day: 'morning',
            },
            {
                name: 'Creatine Monohydrate',
                brand: '',
                category: 'Amino Acid',
                form: 'powder',
                color_hex: '#3cc4b4',
                dosage_amount: 5,
                dosage_unit: 'g',
                frequency: 'daily',
                time_of_day: 'morning',
            },
        ],
    },
]

export async function seedProtocols() {
    const supabase = await createClient()

    const { count } = await supabase.from('protocols').select('*', { count: 'exact', head: true })

    if (count === 0) {
        await supabase.from('protocols').insert(defaultProtocols)
    }
}

export async function adoptProtocol(protocolId: string) {
    const supabase = await createClient()
    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        return { error: 'Please sign in to adopt a protocol.' }
    }

    const { data: protocol, error: fetchError } = await supabase
        .from('protocols')
        .select('*')
        .eq('id', protocolId)
        .single()

    if (fetchError || !protocol) {
        return { error: 'Protocol not found.' }
    }

    const rawSupplements: unknown[] = Array.isArray(protocol.supplements) ? protocol.supplements : []
    const adoptedSupplements = rawSupplements.filter(
        (item: unknown): item is {
            name: string
            brand?: string
            category?: string
            form?: string
            color_hex?: string
            dosage_amount?: number
            dosage_unit?: string
            frequency?: string
            time_of_day?: string
        } => Boolean(item && typeof item === 'object' && typeof (item as { name?: unknown }).name === 'string' && (item as { name: string }).name.trim())
    )

    if (adoptedSupplements.length === 0) {
        return { error: 'This protocol does not contain any valid supplements to adopt.' }
    }

    let insertedCount = 0
    for (let idx = 0; idx < adoptedSupplements.length; idx++) {
        const supp = adoptedSupplements[idx]
        const fallbackColor = HAVEN_SUPPLEMENT_COLORS[idx % HAVEN_SUPPLEMENT_COLORS.length]
        const cleanBrand =
            typeof supp.brand === 'string' && supp.brand.trim().toLowerCase() !== 'generic'
                ? supp.brand.trim()
                : ''

        const { data: newSupp, error: suppError } = await supabase
            .from('supplements')
            .insert({
                user_id: user.id,
                name: supp.name.trim(),
                brand: cleanBrand,
                category: supp.category || 'General',
                form: supp.form || 'pill',
                color_hex: supp.color_hex || fallbackColor,
            })
            .select()
            .single()

        if (suppError || !newSupp) {
            console.error('Failed to insert supp', suppError)
            continue
        }

        const { error: schedError } = await supabase.from('schedules').insert({
            user_id: user.id,
            supplement_id: newSupp.id,
            dosage_amount: typeof supp.dosage_amount === 'number' && Number.isFinite(supp.dosage_amount) ? supp.dosage_amount : 1,
            dosage_unit: supp.dosage_unit || 'serving',
            frequency: supp.frequency || 'daily',
            time_of_day: supp.time_of_day || 'morning',
            is_active: true,
        })

        if (schedError) {
            console.error('Failed to insert schedule', schedError)
        }
        insertedCount++
    }

    if (insertedCount === 0) {
        return { error: 'Could not adopt protocol supplements. Please try again.' }
    }

    revalidatePath('/dashboard')
    revalidatePath('/library')

    return { success: true }
}
