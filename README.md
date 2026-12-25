# PLCpedia Academy & Virtual Engineering Studio · v1.7

Portal educativo independiente de M.C. Alejandro Triunfo Cruz · TecNM Campus Culiacán.

**Acceso:** https://atriunfo.github.io/PLCENCICLOPEDIA/

## Uso

- Abre `index.html`, selecciona una unidad y entra al laboratorio. La portada anterior sigue disponible en `portal-v1-6.html`.
- Los nueve módulos originales, el simulador de bombas y su PDF permanecen en sus rutas anteriores.
- Cada unidad añade objetivos, tres tareas, una bitácora, estado y un cuestionario de tres preguntas. El examen integrador elige diez preguntas del banco de 27 y baraja opciones.
- Recursos: descarga el QR, PDF del alumno y el informe de avance JSON. El panel docente importa informes JSON, consolida CSV y registra rúbricas de 100 puntos (20/30/25/15/10).
- ES/EN, modo proyector y pantalla completa en la portada. Cada laboratorio conserva sus propios modos e idiomas.
- Desde una carpeta extraída, abrir `index.html` con todos los archivos presentes. El almacenamiento local de archivos depende del navegador. Para utilizar almacenamiento local de forma más consistente, iniciar un servidor HTTP local (`python -m http.server 8000`) y abrir `http://localhost:8000`.

## Alcance y privacidad

La academia no tiene servidor de cuentas, autenticación, acceso exclusivo de docentes, ni almacena datos en GitHub. Progreso, rúbricas y reportes importados se guardan en el navegador local; exportar antes de limpiar el almacenamiento. Usar alias, no datos personales sensibles. Las evaluaciones son ejercicios formativos y no calificaciones oficiales. Las respuestas del cuestionario están disponibles en el código público.

Los laboratorios existentes son herramientas independientes de simulación didáctica. La nueva portada no sincroniza variables de LAD, SCL, gemelos digitales ni HMI. El módulo de conectividad es una demostración, no conexión real. El acceso a un PLC físico requiere un gateway local autorizado, fuera de GitHub Pages. No utilizar la simulación para validar seguridad de equipos reales.

## Verificación local

Se revisaron las rutas originales (HTTP 200) y se probaron en Chromium: los nueve módulos en portada, búsqueda y filtro, registro persistente de tareas, notas y estado, cuestionario de tres preguntas, examen integrador de diez preguntas con cálculo de puntuación, rúbrica y límites, exportación/importación JSON, tratamiento de entradas de usuario como texto, cambio de idioma, proyector, tamaño móvil y visualización del QR.

## v1.8 — Virtual Wiring Lab

Abre `cableado.html` desde la portada o la navegación de Academy. Incluye siete estaciones bilingües de conexiones funcionales (digital 24 V, 0–10 V, 4–20 mA, PT100 de tres hilos, encoder NPN con interfaz virtual, contactor y MICROMASTER 440/motor virtual).

Selecciona dos bornes para agregar un cable; permite eliminar cables o deshacer el último y elegir colores. La validación compara las redes conectadas mediante componentes conexas y admite topologías equivalentes y los dos conductores del mismo extremo RTD intercambiados. Identifica redes faltantes, redes incompatibles y posibles cortos virtuales de alimentación–referencia. La simulación está bloqueada hasta validar un circuito correcto y se apaga ante modificaciones. Las pruebas deterministas del modelo dan una calificación formativa (70 puntos de conexiones, 20 de pruebas, 10 por registro textual de bitácora). La bitácora no se califica por calidad de contenido automáticamente. El botón de ejemplo carga una solución y marca la práctica como asistida; los estudiantes deben construir su propio circuito si se exige trabajo individual.

Se conserva el almacenamiento de Academy v1.7 y se utiliza una clave separada para el laboratorio. El progreso, los cables y la bitácora se guardan en el navegador. Exportación JSON y CSV del laboratorio: informes separados de Academy; no se importan al panel docente v1.7. La impresión muestra la práctica actual. No hay autenticación ni sincronización con equipos y módulos existentes.

El modelo usa terminales funcionales, no pinouts. No incluye esquemas de fuerza, dispositivos de seguridad, fuentes físicas ni parametrización real. El variador y el motor usan una relación de velocidad ideal de 0–1800 RPM; el encoder virtual usa 600 pulsos/vuelta, no una especificación del equipo del docente. Se incluyen enlaces a manuales oficiales del fabricante para consultar el hardware concreto. No se debe cablear ni energizar un equipo real basándose en este laboratorio.

**Pruebas de regresión locales:** revisión en Chromium de los siete montajes y sus tres casos automáticos por estación (21 total), redes equivalentes, cortocircuito y bloqueo de simulación, intercambio de hilos PT100, modificación con simulación activa, persistencia, calificación, informes, idiomas, modo proyector y diseño móvil. También se ejecutó la regresión de Academy v1.7 sin errores de JavaScript.
