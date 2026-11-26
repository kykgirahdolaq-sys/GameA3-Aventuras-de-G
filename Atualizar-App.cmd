@echo off
setlocal
title Atualizar Aventuras de G
cd /d "%~dp0"
where node.exe >nul 2>nul || (echo Instale o Node.js 22.12 ou 24 para atualizar o app. & pause & exit /b 1)
where git.exe >nul 2>nul || (echo Instale o Git para baixar as atualizacoes. & pause & exit /b 1)

echo Baixando a versao mais recente do GitHub...
git pull --ff-only origin main || (echo Nao foi possivel atualizar o repositorio. & pause & exit /b 1)

echo Instalando dependencias...
call npm ci --fetch-retries=5 --fetch-retry-mintimeout=5000 || call npm ci --fetch-retries=5 --fetch-retry-mintimeout=5000 || (echo Falha no npm ci. & pause & exit /b 1)

echo Gerando o instalador...
if exist release rmdir /s /q release
call npm run app:instalador || (echo Falha ao gerar o instalador. & pause & exit /b 1)

echo Fechando o jogo, se estiver aberto...
taskkill /im "Aventuras de G.exe" >nul 2>nul
timeout /t 3 /nobreak >nul

echo Instalando o app...
for %%f in ("release\Aventuras de G Setup *.exe") do start "" /wait "%%f" /S
echo Pronto! Abra "Aventuras de G" pela Area de Trabalho ou pelo Menu Iniciar.
pause
