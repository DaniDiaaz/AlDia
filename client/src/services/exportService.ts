// Importamos el cliente común de la API.
import { apiDownload } from '@/services/apiClient'

// Obtenemos la fecha local (YYYY-MM-DD) para el nombre del archivo.
function getFileDate(): string {
    const now = new Date()

    return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0')
    ].join('-')
}

// Guardamos en el dispositivo un archivo recibido de la API.
function saveFile(file: Blob, name: string): void {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')

    link.href = url
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()

    // Damos tiempo al navegador para iniciar la descarga antes de liberar la memoria.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// Descargamos los movimientos para abrirlos en Excel.
export async function downloadTransactions(): Promise<void> {
    const file = await apiDownload('/export/transactions', 'No se pudieron exportar los movimientos.')

    saveFile(file, `aldia-movimientos-${getFileDate()}.csv`)
}

// Descargamos una copia completa de los datos.
export async function downloadBackup(): Promise<void> {
    const file = await apiDownload('/export/backup', 'No se pudo crear la copia de seguridad.')

    saveFile(file, `aldia-copia-${getFileDate()}.sql`)
}
