// Service Worker for SuppSync PWA - Push Notifications & Reminders

function sanitizeNotificationUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return '/dashboard'
    const trimmed = rawUrl.trim()
    if (
        !trimmed.startsWith('/') ||
        trimmed.startsWith('//') ||
        trimmed.startsWith('/\\') ||
        /[\r\n\0\\]/.test(trimmed)
    ) {
        return '/dashboard'
    }
    return trimmed
}

self.addEventListener('push', function (event) {
    let data = {}
    if (event.data) {
        try {
            data = event.data.json() || {}
        } catch {
            data = { body: event.data.text ? event.data.text() : undefined }
        }
    }

    const title = typeof data.title === 'string' && data.title.trim() ? data.title : 'SuppSync Reminder'
    const body = typeof data.body === 'string' && data.body.trim() ? data.body : 'Time to take your scheduled supplements.'
    const tag = typeof data.tag === 'string' && data.tag.trim() ? data.tag : 'supplement-reminder'

    const options = {
        body,
        vibrate: Array.isArray(data.vibrate) ? data.vibrate : [200, 100, 200],
        tag,
        renotify: true,
        requireInteraction: true,
        data: {
            url: sanitizeNotificationUrl(data.url),
            tag,
        },
        actions: [
            { action: 'open', title: 'Open App' },
            { action: 'snooze', title: 'Snooze 10m' },
            { action: 'dismiss', title: 'Dismiss' },
        ],
    }

    event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', function (event) {
    event.notification.close()

    const url = sanitizeNotificationUrl(event.notification.data?.url)
    const tag = typeof event.notification.data?.tag === 'string'
        ? event.notification.data.tag
        : 'supplement-reminder'

    if (event.action === 'snooze') {
        event.waitUntil(
            new Promise((resolve) => {
                setTimeout(() => {
                    self.registration
                        .showNotification('SuppSync Snoozed Reminder', {
                            body: 'Your 10-minute snooze is up. Time to log your supplements.',
                            vibrate: [200, 100, 200],
                            tag: 'snooze-' + tag,
                            renotify: true,
                            requireInteraction: true,
                            data: { url: '/dashboard' },
                            actions: [
                                { action: 'open', title: 'Open App' },
                                { action: 'snooze', title: 'Snooze 10m' },
                                { action: 'dismiss', title: 'Dismiss' },
                            ],
                        })
                        .then(resolve)
                }, 10 * 60 * 1000)
            })
        )
        return
    }

    if (event.action === 'dismiss') {
        return
    }

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
            for (const client of clientList) {
                if (client.url.includes('/dashboard') && 'focus' in client) {
                    return client.focus()
                }
            }
            return clients.openWindow(url)
        })
    )
})

self.addEventListener('activate', function (event) {
    event.waitUntil(clients.claim())
})
