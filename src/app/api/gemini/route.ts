import { generateText, type ModelMessage } from 'ai'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

const google = createGoogleGenerativeAI({
    apiKey: process.env.GEMINI_API_KEY || '',
})

export async function POST(req: Request) {
    try {
        const supabase = await createClient()
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        let body: { prompt?: unknown; image?: unknown }
        try {
            body = await req.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
        }

        const { prompt, image } = body
        if (typeof prompt !== 'string' || !prompt.trim()) {
            return NextResponse.json({ error: 'A non-empty prompt string is required' }, { status: 400 })
        }
        if (image !== undefined && typeof image !== 'string') {
            return NextResponse.json({ error: 'Image must be a base64 string when provided' }, { status: 400 })
        }

        if (!process.env.GEMINI_API_KEY) {
            return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
        }

        if (image) {
            const base64Data = image.replace(/^data:image\/\w+;base64,/, '')
            const messages: ModelMessage[] = [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: prompt },
                        { type: 'image', image: base64Data },
                    ],
                },
            ]

            const result = await generateText({
                model: google('gemini-2.5-flash'),
                messages,
            })

            return NextResponse.json({ response: result.text })
        }

        const result = await generateText({
            model: google('gemini-2.5-flash'),
            prompt,
        })

        return NextResponse.json({ response: result.text })
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Internal Server Error'
        console.error('GEMINI API ERROR:', error)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
