# HoleStats 0.2.1

## Catálogo de España

La aplicación incluye 542 fichas de Hole19 en public/campos-es.json. El buscador de Campos se carga automáticamente y queda disponible sin conexión tras la primera carga completa. Algunas barras están pendientes de revisión. Mis campos, las correcciones y las partidas se conservan en el dispositivo y se incluyen en la copia de seguridad local. Para publicar una actualización, verifica la autorización y el contenido del catálogo, sustituye el JSON público e incrementa la versión de caché.

Busca por nombre o localidad, filtra por comunidad, longitud o Pitch & Putt y revisa la tarjeta. Añade cada barra que quieras usar. Las barras del mismo recorrido y par se agrupan. Si el mismo campo de nueve hoyos aparece dos veces, verifica la opción de dos vueltas. El sistema solo ofrece esa opción si coinciden pares y distancias. En Arcosur se vinculan las fichas de 9 y 18 de la misma salida cuando son compatibles y se mantiene el identificador original. Los metros existentes se conservan. Usa Editar para corregir distancias y Fichas de barras para los índices y valoraciones. Las partidas anteriores no cambian.

## Extracción privada autorizada

Con Node, npm ci y Microsoft Edge instalados, ejecuta node catalog.cjs --list para obtener el listado con las fichas iniciales y Campos-ES.csv. Para completar las barras ejecuta node catalog.cjs únicamente si tienes autorización para la extracción. Ambos modos requieren permiso. El proceso visita las fichas públicas de Hole19 con Playwright sin iniciar sesión. Mantiene una sola página, espera entre selecciones y guarda el progreso en private. Si se interrumpe repite el comando. No ejecutes dos procesos sobre el mismo directorio. Para una descarga nueva, archiva la carpeta private antes de usar --refresh. La opción --pilot prueba tres clubes de Aragón. No combines --pilot y --refresh sobre un catálogo que quieras conservar.

El índice nacional se cruza con las páginas regionales. La primera pasada recoge metadatos y tarjeta predeterminada. Se completan las tarjetas desde los selectores y se reintentan las pendientes. El archivo informe.json indica cobertura, incidencias y campos pendientes. Las distancias se normalizan mediante la unidad declarada en la ficha y los totales se cotejan con los de cada barra. El filtro Pitch & Putt usa una coincidencia textual orientativa. Las incidencias requieren revisión. Los archivos en private no deben subirse al repositorio ni publicarse con la web.

## Uso local

Con Node.js 18 o posterior, ejecuta npm start en esta carpeta y abre http://127.0.0.1:4173. Las bibliotecas están incluidas en public. El servidor solo sirve esa carpeta y solo acepta conexiones locales.

En Partidas, pulsa Importar Excel. Admite las hojas Arcosur Amarillo y Arcosur Negro con columnas HOYO, PAR, R1.1, R1.2 y siguientes. La fila 1 contiene los títulos y las filas 2 a 10 los hoyos. R1 es la partida más reciente de cada hoja. Las partidas sin fecha se ordenan antes de las fechadas. No se conoce la cronología entre hojas. Las tarjetas manuales de nueve hoyos en campos de 18 representan los primeros nueve. Cada partida usa una barra. La desviación típica es poblacional. El filtro de periodo se aplica por barra y longitud.

La demostración solo se muestra en Inicio sin partidas guardadas. Se omite al exportar. Los datos se guardan en IndexedDB por navegador y origen. Usa una sola pestaña para editar y exporta una copia en Ajustes antes de cambiar de dominio, dispositivo o navegador. Restaurar sustituye todos los datos.

Para usar en móvil publica únicamente el contenido de public bajo HTTPS en la raíz del sitio, por ejemplo con Vercel. No publiques los adjuntos. Abre una vez con conexión antes de instalar. Al modificar archivos incrementa la versión de caché en sw.js.

Pruebas con Edge instalado y npm ci, luego npm test -- "ruta/al/gstats.xlsx". El servidor de pruebas usa un puerto temporal y los resultados de prueba se guardan en .qa.
