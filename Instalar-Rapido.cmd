@echo off
setlocal
title Instalar Aventuras de G
where node.exe >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Instale o Node.js 22.12 ou 24 para atualizar o jogo.
    if /i not "%~1"=="/auto" pause
    exit /b 1
)
rem /local: instala o commit desta pasta mesmo que ainda nao esteja no GitHub.
set "extra="
for %%a in (%*) do if /i "%%~a"=="/local" set "extra=--local"
where git.exe >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Instale o Git para Windows e abra este arquivo novamente.
    if /i not "%~1"=="/auto" pause
    exit /b 1
)
if exist "%~dp0jogo.bundle" (
    node "%~dp0scripts\instalar-pacote.mjs"
) else (
    node "%~dp0scripts\instalar-rapido.mjs" %extra%
)
set "resultado=%errorlevel%"
if not "%resultado%"=="0" if /i not "%~1"=="/auto" pause
exit /b %resultado%
