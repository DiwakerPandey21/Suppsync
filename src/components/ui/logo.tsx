import { cn } from "@/lib/utils"

export function LogoHorizontal({ className }: { className?: string }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src="/assets/suppsync-logo-horizontal.png"
            alt="SuppSync"
            decoding="async"
            className={cn("h-8 w-auto object-contain", className)}
        />
    )
}

export function LogoStacked({ className }: { className?: string }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src="/assets/suppsync-logo-stacked.png"
            alt="SuppSync"
            decoding="async"
            className={cn("h-24 w-24 object-contain", className)}
        />
    )
}
