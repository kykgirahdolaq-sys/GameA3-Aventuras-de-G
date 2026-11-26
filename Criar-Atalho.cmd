@echo off
setlocal
set "AVENTURAS_DIR=%~dp0"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference = 'Stop'; $desktop = [Environment]::GetFolderPath('DesktopDirectory'); if (-not (Test-Path -LiteralPath $desktop -PathType Container)) { throw 'Pasta da Area de Trabalho indisponivel.' }; $target = Join-Path $env:AVENTURAS_DIR 'Jogar.cmd'; if (-not (Test-Path -LiteralPath $target -PathType Leaf)) { throw 'Jogar.cmd nao encontrado.' }; $path = Join-Path $desktop 'Aventuras de G.lnk'; $shell = New-Object -ComObject WScript.Shell; $link = $shell.CreateShortcut($path); if ((Test-Path -LiteralPath $path) -and $link.TargetPath -ne $target) { throw 'Ja existe um atalho Aventuras de G com outro destino.' }; $link.TargetPath = $target; $link.WorkingDirectory = $env:AVENTURAS_DIR; $link.Description = 'Iniciar Aventuras de G'; $link.IconLocation = (Join-Path $env:AVENTURAS_DIR 'icone.ico'); $link.WindowStyle = 7; $link.Save(); Write-Host 'Atalho criado na Area de Trabalho.'"
if errorlevel 1 (
    pause
    exit /b 1
)
pause
