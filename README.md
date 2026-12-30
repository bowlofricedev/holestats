# HoleStats 0.1

Con Node.js 18 o posterior, ejecuta npm start en esta carpeta y abre http://127.0.0.1:4173. Las bibliotecas están incluidas en public. El servidor solo sirve esa carpeta y solo acepta conexiones locales.

En Partidas, pulsa Importar Excel. Admite las hojas Arcosur Amarillo y Arcosur Negro con columnas HOYO, PAR, R1.1, R1.2 y siguientes. La fila 1 contiene los títulos y las filas 2 a 10 los hoyos. R1 es la partida más reciente de cada hoja. Las partidas sin fecha se ordenan antes de las fechadas. No se conoce la cronología entre hojas. Las tarjetas manuales de nueve hoyos en campos de 18 representan los primeros nueve. Cada partida usa una barra. La desviación típica es poblacional. El filtro de periodo se aplica por barra y longitud.

La demostración solo se muestra en Inicio sin partidas guardadas. Se omite al exportar. Los datos se guardan en IndexedDB por navegador y origen. Usa una sola pestaña para editar y exporta una copia en Ajustes antes de cambiar de dominio, dispositivo o navegador. Restaurar sustituye todos los datos.

Para usar en móvil publica únicamente el contenido de public bajo HTTPS en la raíz del sitio, por ejemplo con Vercel. No publiques los adjuntos. Abre una vez con conexión antes de instalar. Al modificar archivos incrementa la versión de caché en sw.js.

Pruebas con Edge instalado y npm ci, luego npm test -- "ruta/al/gstats.xlsx". El servidor de pruebas usa un puerto temporal y los resultados de prueba se guardan en .qa.
