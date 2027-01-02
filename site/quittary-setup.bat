@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Quittary setup

rem Installs Quittary 0.6.1 into your user folder and opens the dashboard.
rem No administrator rights, no global install. Safe to run again.

set "QDIR=%USERPROFILE%\.quittary"
set "APP=%QDIR%\app-0.6.1"
set "PKG=%APP%\node_modules\quittary"
set "WS=%QDIR%\workspace"

echo.
echo   Quittary setup - installing into "%QDIR%"
echo.

where node >nul 2>nul || goto :need_node
where npm.cmd >nul 2>nul || goto :need_node
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)" || goto :need_node
echo [1/3] using the Node already installed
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
echo [1/3] using portable Node - downloaded from nodejs.org if needed
call :portable v24.24.0 && goto :use_portable
call :portable v22.14.0 && goto :use_portable
echo   Node could not be downloaded or did not match its published checksum.
goto :fail

:use_portable
set "PATH=%NODEDIR%;%PATH%"

:have_node
call :installed && goto :have_package
echo [2/3] installing quittary@0.6.1
call npm.cmd install --prefix "%APP%" --ignore-scripts --no-fund --no-audit --no-save quittary@0.6.1 || goto :no_package
call :installed || goto :no_package
goto :workspace

:have_package
echo [2/3] quittary 0.6.1 is already installed

:workspace
if exist "%WS%\state" if not exist "%WS%\state\tree.json" goto :fail
if exist "%WS%\state\tree.json" if not exist "%WS%\state\registry.json" goto :fail
if not exist "%WS%" mkdir "%WS%" || goto :fail
cd /d "%WS%" || goto :fail
set "QTR_ROOT=%WS%"
if not exist "%WS%\state\tree.json" node "%PKG%\qtr.mjs" init || goto :fail
if not exist "%WS%\state\tree.json" (
  echo   Setup is not complete. Run this file again and answer the prompts.
  goto :fail
)

rem Leave a way back: this file is idempotent, so the launcher IS this
rem installer - re-run skips every step and lands on the dashboard. Copy it
rem into the install folder and put shortcuts on the Desktop and Start Menu.
rem Extract the shortcut icon (embedded base64 of the brand mark)
(
echo AAABAAMAEBAAAAEAIAAEAgAANgAAACAgAAABACAA4wMAADoCAAAwMAAAAQAgAPEF
echo AAAdBgAAiVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAABuUlEQVR4
echo nJxTTSgEYRh+vpmxFtmhFcLuWH8REUnKQTlRDpQz5cjRgYufi3CUkxMXyUnhQLm4
echo WCUHB2xE7dpt21prdmPZaXfGN1OmGdau9qmvad7e9/ne9/melwNFtdM5zLCYg0Ja
echo QVCCTFAggig3cgqrAZ/viDhqHSMgzD5ygSKPcgqYWWKINdUUQKiw6v8WjoBlCQ7O
echo X9I0w8xyhKDlO1BgIViaqIf7VtSTbIUs+tpKcO//gMcXNxGotRz98nqAIWAo78a+
echo X09ylOej0p6PycEqbJ0Eced9N3LwDLIgIcmw0BESUgrrU40Y6DRrzP1VaLflYajH
echo jmAkgZVdL/giDmI8CVel1ZSXtgN17sVxF8JRCf3tpZoG149vCIQlxBNydoL+jlKc
echo Xb/i+DKChe0ndDUUa6+RDmkJHgJxDNL2y/g8LE/WacVSUvk/gfpcm4cBzIw58UlF
echo NPriJ0wiJuktIVHC3nybKUlWFLg3ujVN1JGMIA6XoLpG9wLHquf3vK1CEZrp2TkN
echo GcNRUlMruKmjepEDaGMX1HvyGnKEWsvGxJin2MZfEQYCXWcbjVozX6ut8xVd52m/
echo 9/ngCwAA///2ilI/AAAABklEQVQDACEhi1FTeK8AAAAAAElFTkSuQmCCiVBORw0K
echo GgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAADmElEQVR4nLSWbUhTURjHz727
echo LpubTmdmZenS6TbLyqZGBRVJYZRR6SoI+lKaJVQmBRVECEEfzAh6QY2kFoQvM1cW
echo EVISFKXNSp3iNs3XnE6dbk73cr2dcW1J3uvmXD8G255znv//nnOee++DEQQB/qBs
echo UJaWlWm0mja12mAwgPnA5XKjBQJBlCA9LS1+Q7wzjpAGFoslv+BWYXHR1NQUWBgo
echo imaezMjNueDj4zNtoGpRnc7Obu9oB95DJBQV5OeLRWIU/qlSKLyrDmlpbYGy8AdS
echo V19/SJo28yS8BYIgr19WYxXyCkr1Heu4onA/mlwiZpXfA0VPS9cEoAfKPpHJsGaV
echo inL4xolIDgujS4WXlyT0P3StqXfIAujRaLWIOG6N0WicPVZ3T9KgMWXcap09FB22
echo WH49Dp8i9Abr8ZuqHr2VziA4OBilVHeHV5+HAjmY7HJsWDCTbo5er0eBp/TqLWfv
echo arhsh0fEUl+6aZ4YkCWxjMectOL3Fb1BHOzZVXEcn7oiMFoVAtDVrsXmuNv3b14C
echo P2SEzUKLcoVJZ77OwwA4Cpk63qWz5Mk6eBwfZ0S6PcRqxyknY3OqTzugCMhKXZGS
echo yIPbohuxvfs2crui22b/u749STwCUC/XrTO4kx2dlRo2YLA+rdF1D0we37Ws5KII
echo RdxJnXOLSFISg7avD7xcrFF8GiIjm2MDCnOEx5JDH7/td5nuegUpSTyj2e5Uh3xs
echo Hu3oN+9OCAJu4NogxJ85arb/Exw14UsDmcANXBuo+8yhgUx/P4YzsjrUl7/cV9s3
echo AdzAtUFZ7SDGQOGmS6I5vkwkXsCuzIsLYGGltTrgBq4P+Ue7Kb+084I0vOSSmIyQ
echo 9XhgS0iNcsRZyp4bQB696W/sGN+zibeCt0g3Yq1pGD64NWRnfND5tFUF5d1z5yIr
echo +eGUA1/uSmw40dYzTjkKbwJxOHvxIoa2zzxstK3ls38NW/ZdaQTur6DppylRGJAQ
echo EwDmgohczop07BmibDNRzkA2JGyET23gEQkxnIe5orFx+7YcJU7V7sAXDmNncnJn
echo VyfwiL4hq85gHTPb338fpZwg2ShBY8VisADkHwbzZLTXB8XRI9LDZAvmdVgs1tHD
echo R1A+n59z7jz4D8DuMSIiwtE64ji+d39qs6oZeA/YNFYrXjAYDMejAn49r5BnZZ6C
echo fStYMFDkVEZmlbwSygJnd00C2/ey8nK1Ru1x+x4VGSVNT5/Zvv8GAAD//+y4h3cA
echo AAAGSURBVAMAxmFjfLsyftAAAAAASUVORK5CYIKJUE5HDQoaCgAAAA1JSERSAAAA
echo MAAAADAIBgAAAFcC+YcAAAWmSURBVHic1FoNbJNFGH7ua9eu27p1I3TrutKOwRgM
echo AkIMahQBMSrEiYgGURSNWUBMAI2JEETRGEJMQI2gJBBNUKOJEJgQUUEJSEATEJTf
echo 8bNu/bEM2E/n/tee733txthG6bd+2vZJvq93992173P33nvP3VctIiB7eHZWGjc+
echo JnHM4WAlYMhngBH/ITjQRDcPJc9xxne0sKaK+sv1jbeqzwYqNBeac3U8dSUDK6ca
echo qYgnONo4+OYO1ra2tqr2St/H/QhY7fZZkoSvKJmJxII/gOACb5WronehpleaFTiG
echo vc0YNjPG4tvrA0PPOOZlZZsC/obGQ92FPQQK7PZnmMQ+IuMZEhRh26YbTZnOpgb/
echo CblM3Kx26zQmaX4kn9ciOdAZCPCZ3pqafZLISUyzNImMF0jRSHhFJFhubq45xaD3
echo JbLrDAROaIeUr9UadHOUGL96gQNzp5ghSQr5ci47bGt7EI+uOglfXSdigbBZxwOz
echo yQxpnpKGD07KUW68/Iuhm0GvwWevj0Zmugaxgtx+tpb6foKSRt22n3L+g4MnG6Ju
echo VzBUj7J7hobSZoNM4oX3z8LfHMBgQYNwl5i4ymJ+mMGZ6mZsqvBE3ezuMZk9BARG
echo 2dLxOZFYGBuJVBGF9Pif8duZkLQpDpOIwZ30EuKArd97sfvINTkdK4m4EKB4hBVb
echo L6lCIi4EBERUVYOE8tWX9/lU2Exgy2ujB6wjSBxYPxHTXj2OxigntuIR4EGFlodx
echo 3R/dwqXTSrh/vAnRQvEIDFZwXHC3YuWWi7QeDBy1e9YJ8q3ahuhXaeUu1L2SRSBi
echo M+tRak9Hbo4Ola4WnHY2w98SQMWR67ds07NOKOwhVRXoHSMysPq5Qoy0pt1UTroL
echo Ow9fxYbtLtT5u6AmVItCLz5iwbYVpf2MFxBa8fF7zdjz3niU2NKgJlQZgVJHGpY/
echo YZPTNVdasf5bF06T1Lje2Ilh5E7TJ+agfFY+jGlarH2pCHPX/IVAEKpAFQILH7LI
echo vVzf1Ikn3zmF5rYb1l30ttHlxWVvKz5YUoyRBWmYMs6EXxQIwUhQxYUml4QOML7c
echo 77vJ+N7Yd7weVb4WOT2pWL0Dj5gJFOalIidTJ6cv/90ase4lT+j5naPUOxuL2YW0
echo 2hthjyFyCOTh53qdegom5m8SvdoVnpGOvMhbixHW0POz1S1QCzETEMqi0h1yjWdn
echo 5CE9tf9XTiVpcPTjSeRuBjl/zt0MtaDKWG7+LrQzyzam4Js3x2LGxGxYhuhI1zCM
echo yE/FwoctyDAIb2VoaunEzl+vQi2oEkb3/1GPTyrcWFxWQG5kkMPlzeDhi9FakEIr
echo thEHEimMCmzc5cGyjZXUwwNJBYYqWg+CYSW7rrwIRRZ1jl9V1UIi1p+4+CcmkCYa
echo akqR3UbIaF9dB47SPnj+A7l442kHzRMtPl1egqfePUWLX2zaaNAbmjGkNl8us962
echo el62Tr4mFGXIeaFOi0kPWYbosf2tcdhxqFYOBEJODwaKCXS7wVhHhnzFAjMRW0Tz
echo pt9vKDhlUTwHfjpW10NisOC97uiTrqltkw/NogWzFdrbEIezoeEWA75eVYq01NAm
echo /vl1Z3CssgkK0Ujv7+BDHCB007JNF+TNjsB9Y7OgFNTUp8kyZU0lLVyCOMB1tR21
echo 9e24Rru0TRSGO7qUuSYDP8ysjmHLJMY2IAkR5MHF5EJde5GkCKBzr+R1es+RH/6A
echo ZAPnu3xOn1MOo0HWtZQ+2pE8aOddwSUiIRPwVnnPkz8tQpIgCF7udrtlCdxzkire
echo u2aassSrp6lIYJC7r/E4az7szvfbA+YX2so0kLYhAf9qEAxivqe6ek/vwn5n2TQS
echo 543pGV9Aw4ppj1uMBAAH3807AjM9Ltexvs8i7sJthbYpnLNpVG0yZYeDcSuRik3B
echo 3QZkLAkh5qXEJcr9zhj/2VXlOnir+v8CAAD//9e63U0AAAAGSURBVAMAuRfrdVKU
echo cB8AAAAASUVORK5CYII=
) > "%TEMP%\qtr-ico.b64"
certutil -decode "%TEMP%\qtr-ico.b64" "%QDIR%\quittary.ico" >nul 2>nul
del "%TEMP%\qtr-ico.b64" >nul 2>nul

if /i not "%~f0"=="%QDIR%\quittary-setup.bat" copy /y "%~f0" "%QDIR%\quittary-setup.bat" >nul 2>nul
powershell -NoProfile -Command "$w = New-Object -ComObject WScript.Shell; $target = Join-Path $env:USERPROFILE '.quittary\quittary-setup.bat'; foreach ($lnk in @((Join-Path $env:USERPROFILE 'Desktop\Quittary dashboard.lnk'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Quittary dashboard.lnk'))) { $s = $w.CreateShortcut($lnk); $s.TargetPath = $target; $s.WorkingDirectory = Join-Path $env:USERPROFILE '.quittary'; $s.Description = 'Open the Quittary dashboard'; $s.IconLocation = (Join-Path $env:USERPROFILE '.quittary\quittary.ico'); $s.Save() }" >nul 2>nul
if exist "%USERPROFILE%\Desktop\Quittary dashboard.lnk" echo   A 'Quittary dashboard' shortcut is on your Desktop and Start Menu - use it to come back.

echo [3/3] starting the dashboard - keep this window open, close it to stop
node "%PKG%\qtr.mjs" serve --port 4173 --open --existing || goto :fail
exit /b 0

:installed
if not exist "%PKG%\qtr.mjs" exit /b 1
if not exist "%PKG%\src\qtr-continuity.mjs" exit /b 1
node -e "process.exit(require(process.argv[1]).version==='0.6.1'?0:1)" "%PKG%\package.json"
exit /b %errorlevel%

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
echo   quittary 0.6.1 could not be installed. Nothing older will be used.

:fail
echo.
echo   Setup stopped - see the message above. Help: support@quittary.dev
echo.
pause
exit /b 1
