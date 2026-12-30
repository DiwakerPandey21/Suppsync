import { cn } from "@/lib/utils"

export function LogoHorizontal({ className }: { className?: string }) {
    return (
        <picture className="inline-flex items-center">
            <source type="image/webp" srcSet="/assets/suppsync-logo-horizontal-nav.webp" />
            <img
                src="/assets/suppsync-logo-horizontal.png"
                alt="SuppSync"
                decoding="async"
                className={cn("h-8 w-auto object-contain", className)}
            />
        </picture>
    )
}

export function LogoStacked({ className }: { className?: string }) {
    return (
        <picture className="inline-flex items-center">
            <source type="image/webp" srcSet="/assets/suppsync-logo-stacked-splash.webp" />
            <img
                src="/assets/suppsync-logo-stacked.png"
                alt="SuppSync"
                decoding="async"
                className={cn("h-24 w-24 object-contain", className)}
            />
        </picture>
    )
}
