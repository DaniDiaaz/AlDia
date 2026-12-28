// Importamos los tipos necesarios de Express.
import type { RequestHandler } from 'express'

// Permitimos 10 intentos fallidos por dirección IP cada 15 minutos.
const MAX_ATTEMPTS = 10
const WINDOW_MS = 15 * 60 * 1000

// Guardamos los intentos en memoria. Se reinician al reiniciar el servidor.
const attempts = new Map<string, { count: number; expiresAt: number }>()

// Eliminamos los intentos de una IP después de un inicio de sesión correcto.
export function clearLoginAttempts(ip: string | undefined): void {
    attempts.delete(ip ?? 'unknown')
}

// Middleware que limita los intentos de inicio de sesión.
const loginLimiter: RequestHandler = (req, res, next) => {
    const now = Date.now()
    const key = req.ip ?? 'unknown'

    // Eliminamos los registros caducados para no acumular memoria.
    for (const [ip, entry] of attempts) {
        if (entry.expiresAt <= now) attempts.delete(ip)
    }

    const entry = attempts.get(key) ?? { count: 0, expiresAt: now + WINDOW_MS }

    if (entry.count >= MAX_ATTEMPTS) {
        res.set('Retry-After', String(Math.ceil((entry.expiresAt - now) / 1000)))
        res.status(429).json({
            status: 'error',
            message: 'Demasiados intentos. Espera unos minutos antes de volver a probar.'
        })
        return
    }

    // Contamos el intento antes de comprobarlo para limitar también las peticiones simultáneas.
    entry.count++
    attempts.set(key, entry)

    next()
}

export default loginLimiter
