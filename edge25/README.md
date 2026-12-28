# PLCpedia v2.5 — Industrial Edge Gateway
**M.C. Alejandro Triunfo Cruz · TecNM Campus Culiacán · Laboratorio de automatización**

## Alcance
Gateway local de telemetría **solo lectura de un DB** para S7-1214C + MICROMASTER 440 + encoder. Conserva el contrato DB150 de PLCpedia v1.5. No contiene escrituras al PLC, arranque/paro de CPU, forzado, descarga de programa, descubrimiento de red ni órdenes al motor. La interfaz web local escucha únicamente en 127.0.0.1; no habilitar proxies, túneles, acceso remoto ni redirección de puertos. GitHub Pages únicamente sirve una demo sintética. El PLC permanece bajo su lógica y protecciones existentes. No es SCADA certificado ni sistema de seguridad.

El protocolo S7 clásico requiere que el acceso compatible ya esté autorizado en la CPU; PUT/GET puede permitir a otros clientes leer **y escribir**, aunque este programa solo lea. No reduzca permisos, desactive protecciones ni habilite acceso anónimo en producción. Si no existe acceso autorizado en el banco aislado, mantenga demo y consulte al responsable de seguridad/automatización. Verifique el proyecto y manual del CPU/firmware concreto (TIA V17 puede diferir de versiones actuales). Las pruebas no requieren energizar motor ni cambiar cableado.

## 1 · Prueba inicial sin hardware (Windows)
1. Extraiga el ZIP a una carpeta local (no ejecute directamente desde el ZIP).
2. Compruebe en CMD: `py -3 --version` o `python --version`. Python 3.11/3.12 de 64 bits recomendado.
3. Ejecute **iniciar_demo.bat**. No instala dependencias. Abre http://127.0.0.1:8765/ en el navegador.
4. Observe datos sintéticos. Al comienzo espera el cambio de heartbeat; después de estabilización se habilita la evaluación. A los 35 s se simula la pérdida de señal encoder; tras tres evaluaciones fuera de umbral se activa la alarma. El demo cambia consigna cada 22 s; la estabilización se reinicia en cada cambio.
5. Abra Histórico, IA y exporte CSV/JSON. Termine con Ctrl+C en la ventana Python. El CSV queda en datos/.
6. Para una captura limpia sin falla: `py -3 gateway.py --mode demo --open`. La demo web de GitHub también permite inyectar y restablecer una falla, pero no crea un CSV persistente hasta descargarlo.

## 2 · Contrato del DB de telemetría
Se espera un DB global estándar (no optimizado) dedicado a la copia de datos, número 150 por defecto. Verifique que no haya otro DB150. Use la tabla `DB150_layout.csv`; confirme offsets reales compilados, 24 bytes, big endian. `OB1_telemetria_ejemplo.scl` es únicamente un fragmento de referencia del proyecto anterior, no un bloque importable ni un programa completo. Adapte símbolos, tipos, polaridad y unidades para que coincidan con su proyecto. Revise con las herramientas de ingeniería y el responsable del banco antes de cualquier modificación/descarga. El fragmento copia la orden analógica ya calculada: no modifica QW112 ni debe escribir una salida real. Al integrar use primero PLCSIM o banco desenergizado bajo procedimiento autorizado; no se presupone que PLCSIM admita Snap7.

| Offset | Nombre | Tipo | Interpretación |
|---:|---|---|---|
| 0 | Schema | DInt | Constante 1501 |
| 4 | Heartbeat | DInt | Contador de ciclos con reinicio a 0 en límite 1e9 |
| 8 | RPM_SP | Real | Consigna efectiva después de selector HMI/potenciómetro |
| 12 | RPM_PV | Real | Magnitud RPM medida |
| 16 | Encoder_Hz | Real | Frecuencia real de pulsos por segundo, no RPM |
| 20 | AO_Raw | Int | Copia de orden, contrato 0–27648, no voltaje físico |
| 22 | Flags | Word | bit0 orden de marcha; bit1 listo; bit2 automático; bit3 reversa |

La IP, número DB, rango máximo y PPR se verifican en el equipo del docente. Rack 0/slot 1 es valor inicial típico, no dato confirmado. El PPR efectivo queda `null` para el equipo real: depende del conteo y del encoder. Solo si se verifica se calcula RPM desde Hz mediante 60×Hz/PPR. No se presupone encóder de 60 PPR: ese valor se utiliza exclusivamente en demo.

## 3 · Lectura real (banco aislado y autorizado)
1. Ejecute `instalar_dependencias.bat` (crea .venv y descarga paquetes fijados de PyPI, necesita Internet durante instalación). Se eligieron python-snap7 3.9.1 (API clásica `from s7 import Client`) y paho-mqtt 2.1.0; no se instalaron ni probaron en este entorno de desarrollo.
2. Copie `config.example.json` a `config.local.json`, edite únicamente con datos verificados y guarde en su PC. La IP real está **vacía intencionadamente**. No existe IP predeterminada. Solo IPv4 privadas RFC1918. El gateway no escanea puertos ni otros equipos. No comparta la configuración ni datos de campo públicamente.
3. Confirme DB y offsets, activo identificable, rango de consigna, AO y tiempo de estabilización. Intervalo predeterminado 1 s, configurable 0.5–5 s. Límites de plausibilidad son didácticos, no límites de seguridad.
4. Ejecute `iniciar_real.bat` y confirme la autorización. Alternativa CMD:
   ` .venv\Scripts\python.exe gateway.py --mode real --config config.local.json --authorize-local-read --open `
5. Compruebe firma, heartbeat vivo, comparación contra HMI y valores esperados. El programa se limita a `connect`, `db_read(db,0,24)` y `disconnect`. Sin cambio de parámetros del variador ni escrituras. Si se rechaza conexión, no cambie seguridad: revise con el responsable del banco. Si se pierde calidad, se omiten mediciones inválidas y se intenta reconectar con espera de 2–15 s. Los valores no GOOD no se sustituyen por cero.
6. Detenga con Ctrl+C. Captura limitada a max_samples (86,400 por defecto) para evitar crecimiento ilimitado; al alcanzarla finaliza adquisición, no actúa sobre PLC. No use el gateway como enclavamiento, sistema de emergencia ni control.

## 4 · MQTT y Node-RED opcionales
Instale y configure un broker MQTT **local** autorizado, accesible en 127.0.0.1:1883 (no exposición externa). Inicie gateway con `--mqtt` o `iniciar_real.bat --mqtt`. Publicación QoS 0, sin retención; no suscribe comandos, no reenvía mensajes a PLC. Tema: `plcpedia/edge/<source>/<asset_id>/telemetry`, con JSON de muestra, timestamp, fuente y calidad. Si broker se desconecta, se omite publicación pero continúa CSV. Contador MQTT es encolado, no confirmación de entrega. Configure y pruebe broker local en Node-RED; importe `PLCpedia_Edge_NodeRED.json`, tiene entrada MQTT (separa GOOD/no GOOD) y una consulta HTTP GET manual a 127.0.0.1:8765/api/latest. No se verificó con una instalación real de Node-RED ni MQTT. No conecte el flujo a salidas de planta.

## 5 · Aprender de datos reales (solo si la condición sana fue verificada)
Capture sesiones normales en regímenes permitidos del equipo, con supervisión del docente. No incluya fallas artificiales ni periodos anómalos como normales. En CMD:
```bat
.venv\Scripts\python.exe gateway.py --mode real --config config.local.json --authorize-local-read --label normal --confirm-normal --open
```
Termine la sesión. Repita en condiciones normales a distintas consignas autorizadas; no ordene cambios de velocidad vía gateway. Reúna al menos 150 muestras elegibles (preferible múltiples sesiones y variedad de cargas/consignas). El activo debe coincidir exactamente con config.local.json. Sustituya nombres de archivos de ejemplo por los CSV reales:
```bat
.venv\Scripts\python.exe train.py datos\sesion1.csv datos\sesion2.csv --source real --asset MM440-LAB --output modelo_real.json
```
Se usa solo fuente/activo correctos, etiqueta normal, GOOD, run_cmd/listo y estable; deduplicación por sesión/sequence; ajuste lineal de RPM medidas vs consigna y validación cronológica 80/20, variación de consigna ≥200 RPM y cobertura mínima del rango en validación. Revise MAE, cobertura de validación y tasa de excedencia. La métrica no valida automáticamente el modelo. El modelo de demostración fue entrenado enteramente con datos sintéticos y se rechaza en modo real.
Cargue expresamente el modelo revisado:
```bat
iniciar_real.bat --model modelo_real.json --mqtt
```
Inferencia solo con GOOD, orden/listo, consigna ≥100 RPM y régimen estable; se inhibe fuera del rango aprendido. Z = abs(RPM_real − RPM_predicha)/sigma, sigma mínimo 10 RPM, umbral didáctico 3.5 y 3 excedencias consecutivas. Alarma independiente de seguimiento: error absoluto > tracking_limit_rpm durante tres muestras estables. El análisis de tendencia es pendiente del residuo absoluto, no vida útil restante; puede confundir cambios de carga, errores de calibración o transitorios. No sustituye diagnóstico físico/protecciones. No hay modelo real incluido.

## 6 · SCADA e históricos
Panel local: indicadores, calidad, señales, tendencias y tabla hasta 1,800 muestras, eventos hasta 250; exporte CSV completo y JSON portátil de últimas 1,800 muestras. En PLCpedia v2.4 el botón Importar JSON acepta el archivo `PLCpedia_Edge_Historico.json`; abre como archivo de solo lectura, con origen DEMO/REAL declarado y sin OEE ficticio. Use una copia local del portal para datos privados; GitHub Pages no recibe ni almacena las muestras, pero el navegador descarga código público. No se comunica con localhost desde la página pública. API HTTP local GET solamente: /api/latest, /api/history, /api/csv, /api/edge-history. No hay API de comandos. Accesible solo desde la laptop donde se ejecuta; proyector mediante pantalla de la laptop. Los alumnos pueden usar demo pública por QR.

## Troubleshooting / diagnóstico
- Python no reconocido: verifique instalación/command line; demo sin dependencias.
- Puerto ocupado: cierre la otra instancia o `gateway.py --mode demo --port 8766 --open`.
- HEARTBEAT_PENDING/STALE: verifique contador y ejecución del DB con su herramienta de ingeniería autorizada. Nunca fuerce CPU a RUN.
- SCHEMA_ERROR/RANGE_ERROR: compare tabla, offsets, tipos y escala con DB compilado. No cambie escalas del sistema para satisfacer el decoder.
- Sin modelo: normal en modo real inicial; capture datos y entrene.
- Captura con mala calidad, modelo fuera de rango o recién arrancado: valores no evaluables, no se interpretan como normales.

## English quick start
Extract ZIP; use Python 3.11/3.12. Run iniciar_demo.bat (no hardware or dependencies). For authorized isolated lab only, review the DB150 contract and existing CPU access with the responsible engineer. Install fixed optional packages in the local venv; copy config.example.json to config.local.json and enter verified private IP, DB, and asset. Run iniciar_real.bat and confirm the read-only acquisition. Do not lower CPU protections. CSV stays on your computer; exported v25 JSON opens in v2.4 historian as read-only. MQTT is opt-in, loopback broker only, publish-only; the Node-RED JSON is an example requiring local setup. Model training is offline and rejects demo/real asset mismatches. This is a teaching prototype, not a safety-certified industrial application.

## Referencias
- Siemens S7-1200 GET/PUT y seguridad: https://docs.tia.siemens.cloud/r/simatic_s7_1200_manual_collection_enus_20/communication/s7-communication/get-and-put-read-and-write-from-a-remote-cpu
- API S7 clásica python-snap7: https://python-snap7.readthedocs.io/en/latest/API/client.html
- Paho MQTT: https://eclipse.dev/paho/files/paho.mqtt.python/html/
