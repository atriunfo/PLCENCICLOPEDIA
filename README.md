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
