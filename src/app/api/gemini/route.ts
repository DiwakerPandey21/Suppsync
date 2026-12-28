import { generateText, type ModelMessage } from 'ai'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { z } from 'zod'
import { checkRateLimit, validateImageDataUrl } from '@/lib/api-guard'

const google = createGoogleGenerativeAI({
    apiKey: process.env.GEMINI_API_KEY || '',
})

const geminiRequestSchema = z.object({
    prompt: z
        .string()
        .trim()
        .min(1, 'A non-empty prompt string is required')
        .max(8000, 'Prompt must be 8000 characters or fewer'),
    image: z.string().optional(),
})

export async function POST(req: Request) {
    try {
        const supabase = await createClient()
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const rate = checkRateLimit(`gemini:${user.id}`, {
            maxRequests: 20,
            windowMs: 60_000,
        })
        if (!rate.allowed) {
            return NextResponse.json(
                { error: 'Too many AI requests. Please wait a moment and try again.' },
                {
                    status: 429,
                    headers: { 'Retry-After': String(rate.retryAfterSeconds) },
                }
            )
        }

        let rawBody: unknown
        try {
            rawBody = await req.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
        }

        const parsed = geminiRequestSchema.safeParse(rawBody)
        if (!parsed.success) {
            const firstIssue = parsed.error.issues[0]?.message || 'Invalid request payload'
            return NextResponse.json({ error: firstIssue }, { status: 400 })
        }

        const { prompt, image } = parsed.data

        let validatedImageBase64: string | null = null
        if (image !== undefined) {
            const imgCheck = validateImageDataUrl(image)
            if (!imgCheck.ok) {
                return NextResponse.json({ error: imgCheck.error }, { status: imgCheck.status })
            }
            validatedImageBase64 = imgCheck.base64
        }

        if (!process.env.GEMINI_API_KEY) {
            return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
        }

        if (validatedImageBase64) {
            const messages: ModelMessage[] = [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: prompt },
                        { type: 'image', image: validatedImageBase64 },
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
