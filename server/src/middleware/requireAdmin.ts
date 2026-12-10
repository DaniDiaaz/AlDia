// Importamos los tipos necesarios de Express.
import type { RequestHandler } from "express"

// Importamos jsonwebtoken para verificar los tokens.
import jwt from 'jsonwebtoken'

// Middleware que comprueba si el usuario tiene permisos de administrador.
const requireAdmin: RequestHandler = (req, res, next) => {
    // Obtenemos la cabecera de autenticación de la petición.
    const authorization = req.headers.authorization

    // Comprobamos que exista la cabecera y que utilice el formato Bearer.
    if (!authorization || !authorization.startsWith('Bearer')) {
        res.status(401).json({
            status: 'error',
            message: 'Debes iniciar sesión como administrador.'
        })

        return
    }

    // Extraemos el token de la cabecera.
    const token = authorization.slice(7)

    // Obtenemos la clave secreta desde las variables de entorno.
    const jwtSecret = process.env.JWT_SECRET

    // Comprobamos que la clave secreta esté configurada.
    if (!jwtSecret) {
        res.status(500).json({
            status: 'error',
            message: 'La configuración de autenticación no está completa.'
        })

        return
    }

    try {
        // Verificamos que el token sea válido y no haya caducado.
        jwt.verify(token, jwtSecret)

        // Si todo es correcto, permitimos seguir con la petición.
        next()
    } catch {
        // Si el token no es váñido o ha caducado, denegamos el acceso.
        res.status(401).json({
            status: 'error',
            message: 'La sesión no es válida o ha caducado.'
        })
    }
}

export default requireAdmin