@echo off
REM Starts Bench. The first time, and whenever requirements.txt changes, it installs what Bench and the labs need into .venv.
cd /d "%~dp0"
set PYTHON=.venv\Scripts\python.exe
if not exist %PYTHON% python -m venv .venv
fc requirements.txt .venv\installed.txt >nul 2>&1
if errorlevel 1 (
  echo Installing the packages in requirements.txt, a few minutes the first time...
  %PYTHON% -m pip install --quiet --disable-pip-version-check -r requirements.txt && copy /y requirements.txt .venv\installed.txt >nul
)
%PYTHON% platform\server.py
pause
