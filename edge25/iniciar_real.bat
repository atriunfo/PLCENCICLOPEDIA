@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Ejecute instalar_dependencias.bat antes de iniciar la lectura real.
  pause
  exit /b 1
)
if not exist config.local.json (
  copy config.example.json config.local.json >nul
  echo Se creo config.local.json CON IP VACIA.
  echo Edite y verifique la IP, DB, activo y escalas. Vuelva a ejecutar este BAT.
  notepad config.local.json
  exit /b 0
)
echo SOLO LECTURA del DB de telemetria configurado.
echo No usar en una red de produccion ni reducir protecciones del PLC.
choice /C SN /M "Confirma banco aislado autorizado, DB y offsets verificados"
if errorlevel 2 exit /b 0
".venv\Scripts\python.exe" gateway.py --mode real --config config.local.json --authorize-local-read --open %*
pause
