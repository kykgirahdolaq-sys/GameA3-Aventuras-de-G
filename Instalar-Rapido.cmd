@echo off
setlocal
rem Medicoes no Linux, com Git local e cache aquecido:
rem Sem novidade: 0,12 s. So codigo: 3,22 s. Chamadas ao Windows simuladas.
rem Dependencia nova: 18,48 s ate a falha do Wine durante a geracao do NSIS.
rem O tempo total dessa instalacao ainda precisa ser medido no Windows.
title Instalar Aventuras de G
where node.exe >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Instale o Node.js 22.12 ou 24 para atualizar o jogo.
    if /i not "%~1"=="/auto" pause
    exit /b 1
)
node "%~dp0scripts\instalar-rapido.mjs"
set "resultado=%errorlevel%"
if not "%resultado%"=="0" if /i not "%~1"=="/auto" pause
exit /b %resultado%
