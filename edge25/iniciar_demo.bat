@echo off
cd /d "%~dp0"
echo PLCpedia v2.5 - DEMO SIN PLC. Falla sintetica a los 35 segundos.
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" gateway.py --mode demo --demo-fault-after 35 --open
) else (
  where py >nul 2>nul
  if errorlevel 1 (
    python gateway.py --mode demo --demo-fault-after 35 --open
  ) else (
    py -3 gateway.py --mode demo --demo-fault-after 35 --open
  )
)
pause
