@echo off
chcp 65001 >nul
set "PY=%REDPEN_PYTHON%"
if not defined PY if exist "%LOCALAPPDATA%\Programs\Python\Python310\python.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
if not defined PY set "PY=python"
"%PY%" "%~dp0redpen.py" open
