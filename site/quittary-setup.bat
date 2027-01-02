@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Quittary setup

rem Quittary installer and recovery vector - versionless by design.
rem
rem Whatever is installed, whatever version you are stranded on, this file
rem installs the LATEST published quittary into the canonical layout and
rem repairs the launchpad: one constant Quittary shortcut that always opens
rem the newest install. Safe to run again - every step is idempotent.
rem No administrator rights, no global install.

set "QDIR=%USERPROFILE%\.quittary"
set "WS=%QDIR%\workspace"

echo.
echo   Quittary setup - installing into "%QDIR%"
echo.

where node >nul 2>nul || goto :need_node
where npm.cmd >nul 2>nul || goto :need_node
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)" || goto :need_node
echo [1/4] using the Node already installed
goto :have_node

:need_node
set "ARCH="
if /i "%PROCESSOR_ARCHITECTURE%"=="AMD64" set "ARCH=x64"
if /i "%PROCESSOR_ARCHITEW6432%"=="AMD64" set "ARCH=x64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=arm64"
if /i "%PROCESSOR_ARCHITEW6432%"=="ARM64" set "ARCH=arm64"
if not defined ARCH (
  echo   This installer supports 64-bit Windows only.
  goto :fail
)
echo [1/4] using portable Node - downloaded from nodejs.org if needed
call :portable v24.24.0 && goto :use_portable
call :portable v22.14.0 && goto :use_portable
echo   Node could not be downloaded or did not match its published checksum.
goto :fail

:use_portable
set "PATH=%NODEDIR%;%PATH%"

:have_node

rem --- Resolve the latest published version. Never hardcoded: a copy of this
rem --- file from any era must un-strand its user onto what is current TODAY.
echo [2/4] finding the latest release
set "QVER="
set "QMETA=%TEMP%\qtr-latest-%RANDOM%%RANDOM%.json"
curl.exe -fsSL --proto =https -o "%QMETA%" "https://registry.npmjs.org/quittary/latest" >nul 2>nul
if not exist "%QMETA%" goto :no_version
for /f "usebackq delims=" %%v in (`node -p "try{JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version||''}catch{''}" "%QMETA%"`) do set "QVER=%%v"
del "%QMETA%" >nul 2>nul
if not defined QVER goto :no_version
echo   latest release is %QVER%

set "APP=%QDIR%\installations\%QVER%-setup"
set "PKG=%APP%\node_modules\quittary"

call :installed && goto :have_package
echo [3/4] installing quittary@%QVER%
if not exist "%APP%" mkdir "%APP%" 2>nul
call npm.cmd install --prefix "%APP%" --ignore-scripts --no-fund --no-audit --no-save quittary@%QVER% || goto :no_package
call :installed || goto :no_package
goto :workspace

:have_package
echo [3/4] quittary %QVER% is already installed

:workspace
if exist "%WS%\state" if not exist "%WS%\state\tree.json" goto :fail
if exist "%WS%\state\tree.json" if not exist "%WS%\state\registry.json" goto :fail
if not exist "%WS%" mkdir "%WS%" || goto :fail

rem --- Launchpad: the resolver travels inside the package; the constant
rem --- shortcut points at it forever. Copies here are the recovery-vector
rem --- half of the self-healing machinery - the dashboard itself re-ensures
rem --- them at every serve, and this file is the external repair path.
echo [4/4] repairing the launcher and shortcuts
copy /y "%PKG%\src\assets\quittary-launch.mjs" "%QDIR%\quittary-launch.mjs" >nul 2>nul
copy /y "%PKG%\src\assets\quittary.ico" "%QDIR%\quittary.ico" >nul 2>nul
if not exist "%QDIR%\quittary-launch.mjs" (
  echo   The launcher could not be written - the package layout is unexpected.
  goto :fail
)

powershell -NoProfile -NonInteractive -Command "$ErrorActionPreference='SilentlyContinue'; $q = Join-Path $env:USERPROFILE '.quittary'; $res = Join-Path $q 'quittary-launch.mjs'; $ws = Join-Path $q 'workspace'; $node = (Get-Command node.exe -ErrorAction SilentlyContinue).Source; if (-not $node) { $candidates = Get-ChildItem (Join-Path $q 'node-*') -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending; if ($candidates) { $node = Join-Path $candidates[0].FullName 'node.exe' } }; if ($node -and (Test-Path $res)) { $w = New-Object -ComObject WScript.Shell; $icon = Join-Path $q 'quittary.ico'; foreach ($lnk in @((Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Quittary.lnk'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Quittary.lnk'))) { $s = $w.CreateShortcut($lnk); $s.TargetPath = $node; $s.Arguments = '\"' + $res + '\" --open'; $s.WorkingDirectory = $ws; if (Test-Path $icon) { $s.IconLocation = $icon }; $s.Description = 'Open the Quittary dashboard'; $s.Save() } }" >nul 2>nul

rem --- Sweep the stranding species: obsolete versioned shortcuts this or the
rem --- update flow once wrote, plus the legacy bat-pinned shortcut. Only files
rem --- that provably point into quittary install locations are touched.
powershell -NoProfile -NonInteractive -Command "$ErrorActionPreference='SilentlyContinue'; $w = New-Object -ComObject WScript.Shell; foreach ($dir in @([Environment]::GetFolderPath('DesktopDirectory'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'))) { if (Test-Path $dir) { foreach ($f in Get-ChildItem $dir -Filter '*.lnk' -ErrorAction SilentlyContinue) { if ($f.Name -eq 'Quittary.lnk') { continue }; if ($f.Name -notmatch '^Quittary') { continue }; $s = $w.CreateShortcut($f.FullName); $hay = ($s.TargetPath + ' ' + $s.Arguments).ToLower(); if ($hay -match '\.quittary' -or $hay -match 'quittary-setup\.bat') { Remove-Item $f.FullName -Force -ErrorAction SilentlyContinue } } } }" >nul 2>nul

if exist "%USERPROFILE%\Desktop\Quittary.lnk" echo   A 'Quittary' shortcut is on your Desktop and Start Menu - it always opens the newest install.

cd /d "%WS%" || goto :fail
set "QTR_ROOT=%WS%"
if not exist "%WS%\state\tree.json" (
  node "%PKG%\qtr.mjs" init || goto :fail
)
if not exist "%WS%\state\tree.json" (
  echo   Setup is not complete. Run this file again and answer the prompts.
  goto :fail
)

echo.
echo   starting the dashboard - keep this window open, close it to stop
node "%QDIR%\quittary-launch.mjs" --open || goto :fail
exit /b 0

:installed
if not exist "%PKG%\qtr.mjs" exit /b 1
if not exist "%PKG%\src\qtr-continuity.mjs" exit /b 1
node -e "process.exit(require(process.argv[1]).version===process.argv[2]?0:1)" "%PKG%\package.json" "%QVER%"
exit /b %errorlevel%

:no_version
echo   The latest release could not be determined - check your connection.
goto :fail

:portable
set "NODEVER=%~1"
set "NODEDIR=%QDIR%\node-%~1-win-%ARCH%"
if exist "%NODEDIR%\node.exe" if exist "%NODEDIR%\npm.cmd" exit /b 0
set "TMPD=%TEMP%\quittary-%RANDOM%%RANDOM%"
set "ZIP=node-%~1-win-%ARCH%.zip"
mkdir "%TMPD%" || exit /b 1
curl.exe -fsSL --proto =https -o "%TMPD%\SHASUMS256.txt" "https://nodejs.org/dist/%NODEVER%/SHASUMS256.txt" || goto :portable_fail
curl.exe -fsSL --proto =https -o "%TMPD%\%ZIP%" "https://nodejs.org/dist/%NODEVER%/%ZIP%" || goto :portable_fail
powershell -NoProfile -Command "$l = Select-String -LiteralPath (Join-Path $env:TMPD 'SHASUMS256.txt') -SimpleMatch ('  ' + $env:ZIP) | Select-Object -First 1; if (-not $l) { exit 1 }; if ((Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $env:TMPD $env:ZIP)).Hash -ne ($l.Line -split ' ')[0]) { exit 1 }" || goto :portable_fail
if not exist "%QDIR%" mkdir "%QDIR%" || goto :portable_fail
tar -xf "%TMPD%\%ZIP%" -C "%QDIR%" || goto :portable_fail
rmdir /s /q "%TMPD%"
if not exist "%NODEDIR%\node.exe" exit /b 1
exit /b 0

:portable_fail
rmdir /s /q "%TMPD%" 2>nul
exit /b 1

:no_package
echo   the latest quittary could not be installed. Nothing older will be used.

:fail
echo.
echo   Setup stopped - see the message above. Help: support@quittary.dev
echo.
pause
exit /b 1
