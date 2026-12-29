// Importamos Pool para gestionar las conexiones con Postgre.
import { Pool } from "pg";

// Importamos la función que adapta las conexiones al funcionamiento de Vercel.
import { attachDatabasePool } from "@vercel/functions";

// Cargamos las variables de entorno del archivo .env.
import "dotenv/config";

// Detectamos si estamos utilizando una conexión de producción.
const isProduction = process.env.NODE_ENV === "production";

// Configuramos el conjunto de conexiones a Postgre.
export const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        // En producción utilizamos la URL proporcionada por Neon.
        connectionString: process.env.DATABASE_URL,

        // Activamos SSL y comprobamos el certificado de Neon.
        ssl: { rejectUnauthorized: true },

        // Número máximo de conexiones simultáneas.
        max: 5,

        // Tiempo máximo de espera para obtener una conexión.
        connectionTimeoutMillis: 10000,
      }
    : {
        // Dirección del servidor Postgre.
        host: process.env.DB_HOST || "localhost",

        // Puerto de Postgre.
        port: Number(process.env.DB_PORT || 5432),

        // Nombre de nuestra base de datos.
        database: process.env.DB_NAME || "finance",

        // Usuario de Postgre.
        user: process.env.DB_USER || "postgres",

        // Contraseña almacenada en el archivo .env.
        password: process.env.DB_PASSWORD,

        // Número máximo de conexiones simultáneas.
        max: 10,

        // Tiempo máximo de espera para obtener una conexión.
        connectionTimeoutMillis: 5000,
      },
);

// Vercel puede pausar el servidor entre peticiones. Esto cierra antes las conexiones inactivas
// para no reutilizar ninguna que la base de datos ya haya cortado.
if (process.env.VERCEL) {
  attachDatabasePool(pool);
}

// Comprobamos que podemos comunicarnos con Postgre.
export async function testDatabaseConnection(): Promise<void> {
  const result = await pool.query("SELECT NOW() AS current_time");

  // Mostramos información útil para verificar la conexión.
  console.log("Conexión con Postgre establecida correctamente.");
  console.log("Fecha y hora del servidor:", result.rows[0].current_time);
}

// Capturamos errores inesperados del conjunto de conexiones.
pool.on("error", (error) => {
  console.error("Error inesperado en el pool de Postgre:", error);
});
