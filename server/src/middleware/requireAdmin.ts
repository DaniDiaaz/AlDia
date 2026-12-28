// Importamos los tipos necesarios de Express.
import type { RequestHandler } from "express"

// Importamos el pool de conexiones con Postgre.
import { pool } from '../config/database.js'

// Importamos la función que verifica los tokens.
import { isValidAdminToken } from '../config/tokens.js'

// Middleware que comprueba si el usuario tiene permisos de administrador.
const requireAdmin: RequestHandler = async (req, res, next) => {
    // Obtenemos la cabecera de autenticación de la petición.
    const authorization = req.headers.authorization

    // Comprobamos que exista la cabecera y que utilice el formato Bearer.
    if (!authorization || !authorization.startsWith('Bearer ')) {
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
        // Obtenemos el hash actual, que forma parte de la firma de los tokens.
        const result = await pool.query(
            'SELECT password_hash FROM admin_credentials WHERE id = 1'
        )
        const passwordHash = result.rows[0]?.password_hash

        // Si el token no es válido o ha caducado, denegamos el acceso.
        if (!passwordHash || !isValidAdminToken(token, jwtSecret, passwordHash)) {
            res.status(401).json({
                status: 'error',
                message: 'La sesión no es válida o ha caducado.'
            })
            return
        }
    } catch (error) {
        // Un fallo de la base de datos no significa que la sesión haya caducado.
        console.error('Error al comprobar la sesión:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se ha podido comprobar la sesión.'
        })
        return
    }

    // Si todo es correcto, permitimos seguir con la petición.
    next()
}

export default requireAdmin
