// Importamos router para importar las rutas de autenticación.
import { Router } from 'express'

// Importamos bcrypt para comparar contraseñas.
import bcrypt from 'bcryptjs'

// Importamos jsonwebtoken para generar tokens.
import jwt from 'jsonwebtoken'

// Creamos el router de autenticación.
const router = Router()

// Inciamos sesión como admin.
router.post('/login', async (req, res) => {
    try {
        // Obtenemos la contraseña enviada desde el frontend.
        const { password } = req.body

        // Comprobamos que se haya introducido una contraseña.
        if (typeof password !== 'string' || !password.trim()) {
            res.status(400).json({
                status: 'error',
                message: 'Debes introducir una contraseña.'
            })
            return
        }

        // Obtenemos las variables secretas del entorno.
        const passwordHash = process.env.ADMIN_PASSWORD_HASH
        const jwtSecret = process.env.JWT_SECRET

        // Comprobamos que la configuración esté completa.
        if (!passwordHash || !jwtSecret) {
            res.status(500).json({
                status: 'error',
                message: 'La configuración de autenticación no está completa.'
            })
            return
        }

        // Comparamos la contraseña introducida con el hash guardado.
        const passwordIsValid = await bcrypt.compare(password, passwordHash)

        // Si la contraseña no coincide, denegamos el acceso.
        if (!passwordIsValid) {
            res.status(401).json({
                status: 'error',
                message: 'La contraseña es incorrecta.'
            })
            return
        }

        // Generamos un token de admin con una duración de 8 horas.
        const token = jwt.sign(
            { role: 'admin' },
            jwtSecret,
            { expiresIn: '8h' }
        )

        // Devolvemos el token al frontend.
        res.json({
            status: 'ok',
            message: 'Sesión iniciada correctamente.',
            token
        })
    } catch (error) {
        // Registramos el error en el servidor.
        console.error('Error al iniciar sesión:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se ha podido iniciar sesión.'
        })
    }
})

// Exportamos el router.
export default router