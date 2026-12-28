import { GoogleGenerativeAI, type GenerateContentStreamResult } from '@google/generative-ai'
import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

interface ChatMessageInput {
    role?: string
    content?: string
}

interface ChatContextInput {
    supplements?: Array<{ name?: string }>
    recentScores?: Array<{
        energy_score?: number | null
        focus_score?: number | null
        sleep_score?: number | null
    }>
}

export async function POST(req: Request) {
    try {
        const supabase = await createClient()
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        let body: { messages?: unknown; context?: ChatContextInput }
        try {
            body = await req.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
        }

        const { messages, context } = body
        if (!Array.isArray(messages) || messages.length === 0) {
            return NextResponse.json({ error: 'Messages array is required and cannot be empty' }, { status: 400 })
        }

        const validMessages: ChatMessageInput[] = messages.filter(
            (m): m is ChatMessageInput =>
                typeof m === 'object' && m !== null && typeof (m as ChatMessageInput).content === 'string'
        )
        if (validMessages.length === 0) {
            return NextResponse.json({ error: 'At least one message with valid text content is required' }, { status: 400 })
        }

        let systemPrompt = `You are SyncBot, the supplement and fitness assistant for SuppSync.
      Help users with questions about their fitness, supplements, and general wellness.
      Keep answers concise, factual, and formatted with clean markdown.

      IMPORTANT: Use the user's logged data below when relevant to personalize your guidance.`

        if (context) {
            systemPrompt += `\n\n--- USER DATA CONTEXT ---\n`
            if (Array.isArray(context.supplements) && context.supplements.length > 0) {
                systemPrompt += `\nCURRENT STACK: ${context.supplements.map((s) => s.name).filter(Boolean).join(', ')}`
            }
            if (Array.isArray(context.recentScores) && context.recentScores[0]) {
                systemPrompt += `\nLATEST SCORES: Energy=${context.recentScores[0].energy_score ?? 'N/A'}, Focus=${context.recentScores[0].focus_score ?? 'N/A'}, Sleep=${context.recentScores[0].sleep_score ?? 'N/A'}`
            }
            systemPrompt += `\n-------------------------\n`
        }

        const apiKey = process.env.GEMINI_API_KEY
        if (!apiKey) {
            return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
        }

        const genAI = new GoogleGenerativeAI(apiKey)
        const candidateModels = ['gemini-1.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-pro']

        const history = validMessages.slice(0, -1).map((m) => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.content || ' ' }],
        }))
        const latestMsg = validMessages[validMessages.length - 1]?.content || 'Hello'

        let result: GenerateContentStreamResult | null = null
        let lastError: unknown = null

        for (const modelName of candidateModels) {
            try {
                const model = genAI.getGenerativeModel({
                    model: modelName,
                    systemInstruction: systemPrompt,
                })
                const chat = model.startChat({ history })
                result = await chat.sendMessageStream(latestMsg)
                if (result) break
            } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : String(err)
                console.warn(`Gemini Model [${modelName}] unavailable (${msg}). Trying fallback...`)
                lastError = err
            }
        }

        if (!result) {
            throw lastError instanceof Error
                ? lastError
                : new Error('All AI model endpoints are currently unavailable. Please try again in a moment.')
        }

        const stream = new ReadableStream({
            async start(controller) {
                try {
                    for await (const chunk of result.stream) {
                        const chunkText = chunk.text()
                        controller.enqueue(new TextEncoder().encode(chunkText))
                    }
                    controller.close()
                } catch (e: unknown) {
                    const msg = e instanceof Error ? e.message : 'Stream interrupted'
                    controller.enqueue(new TextEncoder().encode('\n[Response stream notice: ' + msg + ']'))
                    controller.close()
                }
            },
        })

        return new Response(stream, {
            headers: {
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache',
            },
        })
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Internal Server Error'
        console.error('SYNCBOT CHAT API ERROR:', error)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
