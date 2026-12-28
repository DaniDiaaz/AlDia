// Importamos jsonwebtoken para generar y verificar los tokens.
import jwt from 'jsonwebtoken'

// Combinamos la clave secreta con el hash de la contraseña. Así, al cambiar la contraseña,
// todos los tokens emitidos anteriormente dejan de ser válidos.
function getSigningKey(jwtSecret: string, passwordHash: string): string {
    return `${jwtSecret}.${passwordHash}`
}

// Generamos un token de admin con una duración de 8 horas.
export function createAdminToken(jwtSecret: string, passwordHash: string): string {
    return jwt.sign(
        { role: 'admin' },
        getSigningKey(jwtSecret, passwordHash),
        { expiresIn: '8h' }
    )
}

// Comprobamos que el token sea válido y no haya caducado.
export function isValidAdminToken(token: string, jwtSecret: string, passwordHash: string): boolean {
    try {
        jwt.verify(token, getSigningKey(jwtSecret, passwordHash))
        return true
    } catch {
        return false
    }
}
