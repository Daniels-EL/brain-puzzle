@echo off
title Deploy Brain Puzzle to GitHub Pages
cd /d "%~dp0"

where gh >nul 2>&1 || (
  echo GitHub CLI not found. Install from https://cli.github.com/
  pause
  exit /b 1
)

echo Checking GitHub login...
gh auth status >nul 2>&1 || (
  echo.
  echo Please log in to GitHub first:
  gh auth login --hostname github.com --git-protocol https --web
  echo.
)

for /f "tokens=*" %%u in ('gh api user -q .login 2^>nul') do set GH_USER=%%u
if "%GH_USER%"=="" (
  echo Could not detect GitHub username. Run: gh auth login
  pause
  exit /b 1
)

echo Logged in as: %GH_USER%
echo.

git rev-parse --git-dir >nul 2>&1 || git init
git add .
git diff --cached --quiet || git commit -m "Update Brain Puzzle"
git branch -M main

gh repo view %GH_USER%/brain-puzzle >nul 2>&1
if errorlevel 1 (
  echo Creating repository %GH_USER%/brain-puzzle ...
  gh repo create brain-puzzle --public --source=. --remote=origin --description "Brain training puzzles - play anywhere, even offline"
) else (
  git remote get-url origin >nul 2>&1 || git remote add origin https://github.com/%GH_USER%/brain-puzzle.git
)

echo Pushing to GitHub...
git push -u origin main

echo Enabling GitHub Pages (Actions workflow)...
gh api -X PUT repos/%GH_USER%/brain-puzzle/pages -f build_type=workflow 2>nul

echo.
echo ========================================
echo  Deployed! Your game will be live at:
echo  https://%GH_USER%.github.io/brain-puzzle/
echo ========================================
echo.
echo First deploy may take 1-2 minutes.
echo Check progress: https://github.com/%GH_USER%/brain-puzzle/actions
echo.
pause
