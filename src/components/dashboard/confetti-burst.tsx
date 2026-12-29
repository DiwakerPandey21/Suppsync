'use client'

import { useEffect, useState, useCallback } from 'react'

interface Particle {
    id: number
    x: number
    y: number
    color: string
    size: number
    rotation: number
    velocityX: number
    velocityY: number
    opacity: number
    isCircle: boolean
}

const COLORS = ['#e3fbb0', '#8ef0d6', '#7ee8d0', '#3cc4b4', '#ffffff', '#9fb8ad']

export function ConfettiBurst({ trigger }: { trigger: boolean }) {
    const [particles, setParticles] = useState<Particle[]>([])

    const createParticles = useCallback(() => {
        if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return
        }
        const newParticles: Particle[] = []
        for (let i = 0; i < 50; i++) {
            newParticles.push({
                id: i,
                x: 50 + (Math.random() - 0.5) * 20,
                y: 35,
                color: COLORS[Math.floor(Math.random() * COLORS.length)],
                size: 4 + Math.random() * 8,
                rotation: Math.random() * 360,
                velocityX: (Math.random() - 0.5) * 8,
                velocityY: -(3 + Math.random() * 6),
                opacity: 1,
                isCircle: Math.random() > 0.5,
            })
        }
        setParticles(newParticles)

        let frame = 0
        const animate = () => {
            frame++
            setParticles(prev =>
                prev.map(p => ({
                    ...p,
                    x: p.x + p.velocityX * 0.3,
                    y: p.y + p.velocityY * 0.3,
                    velocityY: p.velocityY + 0.15,
                    rotation: p.rotation + p.velocityX * 3,
                    opacity: Math.max(0, p.opacity - 0.015)
                })).filter(p => p.opacity > 0)
            )
            if (frame < 120) {
                requestAnimationFrame(animate)
            } else {
                setParticles([])
            }
        }
        requestAnimationFrame(animate)
    }, [])

    useEffect(() => {
        if (trigger) {
            const id = requestAnimationFrame(() => createParticles())
            return () => cancelAnimationFrame(id)
        }
    }, [trigger, createParticles])

    if (particles.length === 0) return null

    return (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden" aria-hidden="true">
            {particles.map(p => (
                <div
                    key={p.id}
                    className="absolute"
                    style={{
                        left: `${p.x}%`,
                        top: `${p.y}%`,
                        width: p.size,
                        height: p.size,
                        backgroundColor: p.color,
                        borderRadius: p.isCircle ? '50%' : '2px',
                        transform: `rotate(${p.rotation}deg)`,
                        opacity: p.opacity,
                        transition: 'none'
                    }}
                />
            ))}
        </div>
    )
}
