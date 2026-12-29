// Importamos Express para crear nuestra API REST.
import express from "express"

// Importamos CORS para permitir las peticiones desde Vue.
import cors from 'cors'

// Cargamos las variables de entorno del archivo .env.
import 'dotenv/config'

// Importamos el pool de conexiones con Postgre.
import { pool } from './config/database.js'

// Importamos las rutas de categorías.
import categoriesRouter from './routes/categories.js'

// Importamos las rutas de transacciones.
import transactionRouter from './routes/transactions.js'

// Importamos las rutas de presupuestos.
import budgetRouter from './routes/budgets.js'

// Importamos las rutas de exportación.
import exportRouter from './routes/export.js'

// Importamos las rutas de autenticación.
import authRouter from './routes/auth.js'

// Importamos el middleware que exige haber iniciado sesión.
import requireAdmin from './middleware/requireAdmin.js'

// Creamos la aplicación Express.
const app = express()

// En Render y en Vercel las peticiones llegan a través de un proxy. Esto permite conocer la IP
// de origen.
if (process.env.RENDER || process.env.VERCEL) {
    app.set('trust proxy', 1)
}

// Definimos el puerto del backend. Si no existe PORT en el archivo .env, utilizamos el 4000.
const PORT = process.env.PORT || 4000

// Permitimos que el frontend pueda comunicarse con el backend.
app.use(cors())

// Permitimos recibir y procesar datos en formato JSON.
app.use(express.json())

// Las rutas de datos requieren sesión, tanto para consultar como para modificar.
// Registramos las rutas de categorías.
app.use('/api/categories', requireAdmin, categoriesRouter)

// Registramos las rutas de transacciones.
app.use('/api/transactions', requireAdmin, transactionRouter)

// Registramos las rutas de presupuestos.
app.use('/api/budgets', requireAdmin, budgetRouter)

// Registramos las rutas de exportación.
app.use('/api/export', requireAdmin, exportRouter)

// Registramos las rutas de autenticación.
app.use('/api/auth', authRouter)

// Endpoint para comprobar que la API está funcionando.
app.get('/api/health', (_req, res) => {
    res.json({
        status: 'ok',
        message: 'AlDía API funcionando correctamente',
    })
})

// Comprobamos que la conexión con Postgre funciona.
app.get('/api/health/db', async (_req, res) => {
    try {
        // Ejecutamos una consulta sencilla para comprobar la conexión.
        const result = await pool.query('SELECT NOW() AS current_time')

        // Devolvemos el resultado si Postgre responde correctamente.
        res.json({
            status: 'ok',
            message: 'Conexión con PostgreSQL correcta.',
            serverTime: result.rows[0].current_time,
        })
    } catch (error) {
        // Registramos el error para poder identificarlo.
        console.error('Error al conectar con PostgreSQL:', error)

        // Informamos al cliente de que la base de datos no está disponible.
        res.status(500).json({
            status: 'error',
            message: 'No se pudo conectar con PostgreSQL.',
        })
    }
})

// Iniciamos el servidor escuchando en todas las interfaces de red.
app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`AlDía API escuchando en ${PORT}`)
})

