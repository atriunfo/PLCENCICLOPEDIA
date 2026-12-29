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

## v1.9 — Industrial Diagnostic Studio

`diagnostico.html` es el centro de diagnóstico interactivo en ES/EN. Incluye 12 casos didácticos y 48 puntos de prueba de entradas/actuadores, 0–10 V, 4–20 mA, PT100, LAD/SCL, encoder, MM440, HMI y comunicaciones. Algunos casos incluyen tendencias de cinco muestras predefinidas por ciclo antes/después de la corrección.

El alumno selecciona el instrumento virtual compatible con cada punto, registra al menos dos lecturas (incluida una desviación), verifica su hipótesis, selecciona una acción correctiva y vuelve a medir dos puntos (incluida una desviación previamente registrada). El modelo verifica el estado reparado de los cuatro puntos. Se calculan 40 puntos por mediciones previas, 30 por diagnóstico, 20 por corrección y 10 por verificación. Las pistas restan 5 puntos del diagnóstico y los intentos incorrectos descuentan 5 puntos de su sección correspondiente (mínimo cero). Los casos son ejercicios formativos, con respuestas en el código público, no exámenes seguros.

Los instrumentos y registros se basan en datos predefinidos de estados con/sin falla, no en un circuito SPICE, firmware real, TIA Portal, tráfico de red ni un motor físico. No hay conexión a equipos. Las mediciones son simbólicas; no sustituye manuales, planes de seguridad ni la intervención de personal calificado. Los resultados, bitácoras y alias se conservan en la clave local propia del laboratorio; las exportaciones JSON y CSV son independientes de Academy y Wiring Lab. Imprime la práctica actual o comparte el enlace QR específico.

## PLCpedia v2.0 — Smart Factory 3D

Nueva fábrica educativa en `fabrica.html`: cuatro células, geometría tridimensional procedural proyectada en Canvas, cámara orbital, HMI virtual, LAD con ramas paralelas y contactos editables, subconjunto SCL de asignaciones booleanas y comparaciones, scan virtual de 100 ms, fallas y tendencias. Pruebas deterministas sobre copias independientes y registros locales. No ejecuta firmware Siemens, no sustituye PLCSIM ni es una herramienta de validación de seguridad; no conecta con un PLC físico. Las velocidades, niveles, tiempos y encoder (600 PPR idealizado) se adoptan como parámetros de enseñanza. En alternancia de bombas, I_LeadA se calcula en el modelo al alcanzar nivel alto; M_Fill y las órdenes de bomba son editables. Los programas SCL exportados son material de aprendizaje, no fuentes directamente importables en TIA Portal. Priorizar seguridad y comprobación independiente antes de cualquier aplicación física.

QR: `qr-factory.svg`.

## PLCpedia v2.1 — Industrial Factory Builder

`constructor.html`: editor de plano 2D de 6 × 4 celdas, 24 equipos como máximo, 12 tipos de componentes, arrastrar/soltar o pulsar para añadir, enlaces de material/fluidos/sensores/accionamiento, inspector de parámetros, nombres simbólicos editables, tres ejemplos (clasificación, nivel, motor/encoder) y proyecto en blanco. LAD y subconjunto SCL ejecutables mediante el compilador didáctico existente. Las salidas no escritas se ponen a cero, el estado de memoria se conserva entre ciclos y el PLC evalúa en orden. HMI virtual, ciclo 100 ms, fallas por equipo, mapa de variables, comprobaciones generales sobre copia del modelo, exportación/importación JSON y CSV. El JSON conserva diseño y programa pero no el estado de ejecución. Los niveles y caudales son porcentajes didácticos, el transporte usa piezas discretas, el encoder indica RPM idealizadas; no se modela cableado físico/firmware Siemens. La verificación general no certifica un proceso industrial, y el código de ejemplo es un subconjunto, no importación directa en TIA Portal. `qr-builder.svg` dirige al constructor.

## PLCpedia v2.2 — Virtual HMI & SCADA Designer

Abre `hmi-scada.html` (QR: `qr-hmi.svg`) o pulsa Diseñar HMI desde el constructor v2.1. Diseña hasta 8 pantallas con rejilla 12 × 8, diez tipos de objetos, etiquetas editables, arrastre y redimensionamiento por inspector, navegación y modo runtime/proyector. Carga tres ejemplos (motor, nivel, clasificación) o un proyecto v2.1 guardado/importado; la HMI ejecuta una copia del programa y modelo, no sincroniza el estado de simulación con la pestaña del constructor. La escritura HMI se limita a I_Run, I_StopOK, I_Aux1, I_Aux2 y referencias de motor virtual SP_*; Q, sensores, nivel, RPM y contadores se leen desde el modelo. El PLC virtual se ejecuta cada 100 ms; las tendencias registran muestras cada 0.5 s lógicos y muestran hasta 60 s recientes, con escala común si se vinculan dos series. Reglas BOOL o comparaciones numéricas, registro ACTIVE/ACK/CLEAR y exportación CSV; cambiar reglas o reiniciar el proceso reinicia el registro según se indica en la interfaz. El JSON HMI (v22) incluye fábrica, programa, pantallas y reglas, no estado ni histórico de ejecución. Los textos de objetos son libres y editables, la interfaz está en ES/EN. Simulador educativo, sin conexión física ni compatibilidad de importación con WinCC/TP700, no sustituye la validación industrial ni una función de seguridad.

## PLCpedia v2.3 — Industrial Network Simulator

Abre `redes.html` o escanea `qr-redes.svg`. Editor de topología (24 equipos, 6×4 celdas), enlaces Ethernet / PROFIBUS abstractos, configuración de IPv4/prefijo, nombres de estación, direcciones DP y dos terminaciones. Hasta 96 canales didácticos de lectura/escritura, intervalo, timeout, retardo y pérdida artificial. PROFINET IO comprueba identidad y direccionamiento de puesta en marcha antes del intercambio de una señal cíclica (el modelo no reproduce tramas RT/DCP); PROFIBUS DP usa un nodo abstracto que representa un segmento lineal, no estrella física. Modbus TCP usa una tabla local de registros base cero, BOOL 0/1 y redondeo de REAL a entero sin signo de 16 bits; OPC UA usa NodeId sintético ns=2;s=TAG y lecturas/escrituras periódicas, sin sesiones seguras, certificados ni suscripciones reales. No hay socket, escaneo de IP ni tráfico real. Modelo de subred sin router, encaminamiento simplificado a través de switches. Paso lógico 100 ms; RTT nominal calculado como 10 ms + doble suma de retardos configurados y entrega cuantizada a los pasos. Los tiempos son parámetros de enseñanza, no garantías industriales. Eventos de cambios de estado, diagnóstico virtual, prueba de canales sobre copia de 8 s lógicos; no certifica seguridad. 

Integración: importar JSON v21/v22 o cargar fábrica/HMI guardada en el mismo navegador. Genera una red OPC UA con PLC, switch y HMI; ejecuta una copia del proyecto y muestra los objetos HMI vinculados como tarjetas funcionales (no replica el diseño gráfico ni sincroniza otras pestañas). La HMI intercambia variables mediante canales, muestra calidad y último dato recibido ante falla, y permite reconocer alarmas. Escritura únicamente mediante las variables virtuales permitidas. Al guardar se exporta configuración; el estado de ejecución no se conserva. Exportaciones CSV e impresión PDF. 

Referencias técnicas: [PI, PROFINET System Description](https://www.profibus.com/fileadmin/media/downloadsection/technical_description_%26_books/PROFINET_System_Description_engl_2018_Update.pdf), [PI, bus termination](https://www.profibus.com/fileadmin/media/wbt/WBT_Assembly_V10_Dec06/en/Seiten/2_1_Busabschluss.html), [Modbus Application Protocol](https://www.modbus.org/file/secure/modbusprotocolspecification.pdf), [OPC UA Part 4 Services](https://reference.opcfoundation.org/specs/OPC-10000-4).


## PLCpedia v2.4 — Industrial SCADA & Data Historian

Abrir `historian.html` (QR: `qr-historian.svg`). La portada Academy y los módulos de redes, HMI y constructor incluyen enlaces. Interfaz ES/EN y modo proyector. Laboratorio educativo local sin conexiones a equipos físicos, sin servidor SCADA, broker MQTT real ni base de datos centralizada.

**Fuentes:** línea de producción sintética con referencia 0–1500 RPM, tiempo ideal fijo 2 s/pieza, velocidad dinámica, temperatura y vibración sintéticas, atascos, desgaste, falla del encoder y rechazos. Ejecuta/Pausa congela o avanza reloj virtual; Marcha/Paro es la orden de proceso; Cerrar turno excluye tiempo de producción planificado. OEE = disponibilidad × rendimiento × calidad; disponibilidad = tiempo operativo/planificado, rendimiento = 2 s × piezas totales/tiempo operativo, calidad = piezas buenas/totales. Si un denominador es cero, el indicador correspondiente no está definido. OEE solo para línea sintética; las otras fuentes no proporcionan todos los datos de calidad y tiempo necesarios. Los tiempos y las señales no representan una calibración física.

Importa proyectos JSON v21/v22/v23 o usa la última fábrica, HMI o red guardada en el mismo navegador. Se ejecuta una **copia** del proyecto original mediante el motor v2.3 (sin sincronización con otras pestañas). Selecciona estación; calidad de datos según estado de dispositivo y canales de entrada virtuales. Último dato con mala calidad se conserva pero no se usa en estadísticas ni tendencias. Falla encoder de la línea sintética modela lectura cero, con comunicación local aún GOOD; no equivale a pérdida de red. Mando y referencias únicamente virtuales. La prueba de cable interrumpe todos los enlaces de la copia; Restaurar recupera su estado previo.

**Histórico:** paso lógico 100 ms, muestreo 0.5/1/2/5 s, hasta 12 etiquetas simultáneas; últimas 1,800 muestras en memoria. Filtro temporal, CSV (valor+calidad), JSON de sesión y guardado automático cada 10 s virtuales y al pausar o salir, sujeto a disponibilidad/espacio del almacenamiento local. Último histórico se abre en solo lectura; Nuevo turno inicia desde cero. El histórico JSON también se puede importar. Las alarmas admiten comparaciones numéricas, BOOL y mala calidad; muestreo periódico, ACTIVE / ACK / CLEAR, no se despeja una condición anterior con calidad desconocida. Registro de hasta 1,000 eventos. Exportar antes de eliminar almacenamiento o cambiar de turno.

**MQTT / Node-RED:** publicador de una etiqueta por muestra, tema base y filtro (+ y #), broker inmediato simulado con fallo por desconexión, validación GOOD, paso/multiplicación/filtro numérico, traza de 300 mensajes, salida de 1,800; CSV de mensajes procesados. No se implementan sockets, QoS, sesiones, retención ni autenticación. El JSON exportado es un flujo Node-RED de demostración con inyector de un dato sintético, mqtt out/in, función y Debug; configura un broker local autorizado en 127.0.0.1:1883 antes de desplegar manualmente. No requiere ni incluye credenciales, escrituras a PLC o dispositivos reales. No se ha probado en una instalación de Node-RED.

**Modelo de anomalías:** aprendizaje estadístico univariante Z-score absoluto (media, desviación muestral con mínimo positivo de dispersión, umbral 3), exige al menos 20 muestras consecutivas numéricas GOOD y confirmación manual de régimen normal. Predicción didáctica de cruce del umbral por regresión lineal de Z en últimas 10 muestras (mínimo 5 válidas); no RUL ni diagnóstico certificado. El modelo se aplica a la fuente y etiqueta seleccionadas hasta borrarlo/entrenar nuevamente; datos sintéticos. No confundir con un sistema de mantenimiento predictivo validado en campo.

Referencias: [OEE calculation](https://www.oee.com/calculating-oee/), [OASIS MQTT 3.1.1](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/mqtt-v3.1.1.html), [Node-RED messages](https://nodered.org/docs/user-guide/messages.html), [MQTT subscribe](https://cookbook.nodered.org/mqtt/subscribe-to-topic).

## PLCpedia v2.5 — Industrial Edge Gateway

- Demo web: `edge25/index.html`. QR: `qr-edge.svg`. Paquete portátil: `PLCpedia_Edge_Gateway_v2_5.zip`.
- Banco físico S7-1214C + MICROMASTER 440 + encoder: Python gateway local, conserva formato DB150 (schema 1501, 24 bytes) de v1.5, únicamente `db_read`. Real requiere IP privada explícita, autorización del banco aislado y offsets verificados; no reducir protecciones CPU. No IP real, datos reales ni modelo real publicados.
- Demo Python sin dependencias, scripts Windows, adquisición opcional python-snap7 3.9.1 y Paho MQTT 2.1.0 (broker local, publicación únicamente). Flujo Node-RED JSON de ejemplo: MQTT in y consulta HTTP GET local, sin comandos.
- Calidad por heartbeat, firma, tipo/rango y frescura; datos inválidos quedan sin valor. Captura CSV local, histórico 1,800 muestras, JSON para SCADA v2.4, regresión lineal offline por activo y fuente, evaluación de residuo en régimen estable. Demo sintética no usada para entrenar el activo físico.
- `historian.html` permite Importar JSON v2.5 (solo lectura; fuente declarada DEMO/REAL; 12 variables, calidad y bitácora; no OEE ficticio ni conexión a localhost desde GitHub Pages). Para datos privados use copia local de PLCpedia. No hay sincronización a Internet ni servidor industrial.
- Consulte `edge25/README.md`: puestas en servicio, alcance y requisitos. Probado localmente con datos sintéticos, cliente S7 falso, HTTP, interfaz y exportaciones; no probado con CPU real, variador, broker MQTT ni Node-RED instalados. Las analíticas no son protecciones ni diagnóstico físico validado.

## Uso y separación de materiales
El portal presente conserva acceso público para enseñanza. Vea [Aviso de uso](uso.html).
La publicación pública de código, PDFs y paquetes no es un mecanismo de control de acceso. La vista [PLCpedia Free](demo-free.html) es una demostración independiente preparada para un futuro despliegue público reducido. El material comercial nuevo debe mantenerse fuera de este repositorio público, en almacenamiento privado con autenticación de servidor. No se han cambiado la visibilidad ni el historial de este repositorio.
