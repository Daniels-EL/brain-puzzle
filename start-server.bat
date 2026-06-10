@echo off
title Brain Puzzle Server
cd /d "%~dp0"
echo.
echo  Brain Puzzle - local server
echo  ===========================
echo.

set PORT=8080

where py >nul 2>&1 && (
  echo Starting on http://localhost:%PORT%
  echo On your phone, open http://YOUR-PC-IP:%PORT%
  echo.
  py -m http.server %PORT%
  goto :done
)

where python >nul 2>&1 && (
  echo Starting on http://localhost:%PORT%
  echo On your phone, open http://YOUR-PC-IP:%PORT%
  echo.
  python -m http.server %PORT%
  goto :done
)

echo Python not found. Install Python or open index.html directly.
echo For mobile install, you need a local server or web hosting.
pause

:done
