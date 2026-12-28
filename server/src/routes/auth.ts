// Importamos router para importar las rutas de autenticación.
import { Router } from 'express'

// Importamos bcrypt para comparar contraseñas.
import bcrypt from 'bcryptjs'

// Importamos la función que genera los tokens.
import { createAdminToken } from '../config/tokens.js'

// Importamos el pool de conexiones con Postgre.
import { pool } from '../config/database.js'

import requireAdmin from '../middleware/requireAdmin.js'

// Importamos el límite de intentos de inicio de sesión.
import loginLimiter, { clearLoginAttempts } from '../middleware/loginLimiter.js'

// Creamos el router de autenticación.
const router = Router()

// Inciamos sesión como admin.
router.post('/login', loginLimiter, async (req, res) => {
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
        const initialPasswordHash = process.env.ADMIN_PASSWORD_HASH
        const jwtSecret = process.env.JWT_SECRET

        // Comprobamos que la configuración esté completa.
        if (!jwtSecret) {
            res.status(500).json({
                status: 'error',
                message: 'La configuración de autenticación no está completa.'
            })
            return
        }

        // Buscamos la contraseña de admin en Neon.
        let credentialResult = await pool.query(
            'SELECT password_hash FROM admin_credentials WHERE id = 1'
        )

        // Si todavía no existe, inicializamos el registro con el hash actual.
        if (credentialResult.rowCount === 0) {
            if (!initialPasswordHash) {
                return res.status(500).json({
                    status: 'error',
                    message: 'No se ha configurado la contraseña inicial del administrador.'
                })
            }

            // Insertamos el hash inicial sin sobrescribir uno existente.
             await pool.query(
                `
                INSERT INTO admin_credentials (id, password_hash)
                VALUES (1, $1)
                ON CONFLICT (id) DO NOTHING
                `,
                [initialPasswordHash]
            )

            // Volvemos a consultar el registro para obtener el hash definitivo.
            credentialResult = await pool.query(
                'SELECT password_hash FROM admin_credentials WHERE id = 1'
            )
        }

        // Obtenemos el hash almacenado.
        const passwordHash = credentialResult.rows[0].password_hash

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

        // El acceso es correcto, así que reiniciamos los intentos.
        clearLoginAttempts(req.ip)

        // Generamos un token de admin.
        const token = createAdminToken(jwtSecret, passwordHash)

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

// Cambiamos la contraseña de admin.
router.post('/change-password', requireAdmin, async (req, res) => {
    try {
        // Recogemos la contraseña actual y la nueva.
        const { currentPassword, newPassword } = req.body

        // Comprobamos que se hayan introducido ambas contraseñas.
        if (
            typeof currentPassword !== 'string' ||
            !currentPassword ||
            typeof newPassword !== 'string' ||
            !newPassword
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Debes introducir la contraseña actual y la nueva.'
            })
        }

        // Comprobamos que la nueva contraseña tenga al menos 8 caracteres.
        if (newPassword.length < 8) {
            return res.status(400).json({
                status: 'error',
                message: 'La nueva contraseña debe tener al menos 8 caracteres.'
            })
        }

        const jwtSecret = process.env.JWT_SECRET

        if (!jwtSecret) {
            return res.status(500).json({
                status: 'error',
                message: 'La configuración de autenticación no está completa.'
            })
        }

        // Obtenemos el hash actual almacenado en Neon.
        const credentialResult = await pool.query(
            'SELECT password_hash FROM admin_credentials WHERE id = 1'
        )

        if (credentialResult.rowCount === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'No se ha encontrado la contraseña de administrador.'
            })
        }

        // Comprobamos que la contraseña actual sea correcta.
        const passwordIsValid = await bcrypt.compare(
            currentPassword,
            credentialResult.rows[0].password_hash
        )

        if (!passwordIsValid) {
            // Usamos 400 porque la sesión sigue siendo válida.
            return res.status(400).json({
                status: 'error',
                message: 'La contraseña actual no es correcta.'
            })
        }

        // Generamos un nuevo hash para la contraseña.
        const newPasswordHash = await bcrypt.hash(newPassword, 12)

        // Guardamos el nuevo hash en Neon.
        await pool.query(
            `
            UPDATE admin_credentials
            SET
                password_hash = $1,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
            `,
            [newPasswordHash]
        )

        // Las sesiones anteriores quedan anuladas, así que devolvemos un token nuevo.
        res.json({
            status: 'ok',
            message: 'La contraseña se ha cambiado correctamente.',
            token: createAdminToken(jwtSecret, newPasswordHash)
        })
    } catch (error) {
        console.error('Error al cambiar la contraseña:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se ha podido cambiar la contraseña.'
        })
    }
})

// Exportamos el router.
export default router