@echo off
setlocal
title Aventuras de G
where node.exe >nul 2>nul
if errorlevel 1 (
    echo Instale o Node.js 22.12 ou 24 para iniciar Aventuras de G.
    pause
    exit /b 1
)
rem Jogar.cmd abre o launcher grafico (atualiza e joga). Jogar.cmd /antigo abre o caminho antigo (navegador).
if /i "%~1"=="/antigo" (
    node "%~dp0scripts\launcher.mjs"
) else (
    node "%~dp0scripts\abrir-launcher.mjs"
)
if errorlevel 1 (
    pause
    exit /b 1
)
