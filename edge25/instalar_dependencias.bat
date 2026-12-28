@echo off
cd /d "%~dp0"
echo Crear entorno local Python 3.11 o 3.12.
where py >nul 2>nul
if errorlevel 1 (
  python -c "import sys; assert sys.version_info >= (3,11), 'Python 3.11+ requerido'"
  if errorlevel 1 goto :fail
  python -m venv .venv
) else (
  py -3 -c "import sys; assert sys.version_info >= (3,11), 'Python 3.11+ requerido'"
  if errorlevel 1 goto :fail
  py -3 -m venv .venv
)
if errorlevel 1 goto :fail
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto :fail
".venv\Scripts\python.exe" -c "from s7 import Client; import paho.mqtt.client; print('Importaciones OK')"
if errorlevel 1 goto :fail
echo Dependencias instaladas. Demo no requiere estos paquetes.
pause
exit /b 0
:fail
echo No se completaron las dependencias. Revise Python, red y mensaje anterior.
pause
exit /b 1
