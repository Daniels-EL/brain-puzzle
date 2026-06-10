@echo off
title Deploy Brain Puzzle to GitHub Pages
cd /d "%~dp0"

set GH_USER=Daniels-EL
set REPO=brain-puzzle

where gh >nul 2>&1 || (
  echo GitHub CLI not found. Install from https://cli.github.com/
  pause
  exit /b 1
)

echo Checking GitHub login...
gh auth status >nul 2>&1 || (
  echo.
  echo Please log in to GitHub as %GH_USER%:
  gh auth login --hostname github.com --git-protocol https --web
  echo.
)

echo Deploying as: %GH_USER%
echo.

git rev-parse --git-dir >nul 2>&1 || git init
git add .
git diff --cached --quiet || git commit -m "Update Brain Puzzle"
git branch -M main

git remote get-url origin >nul 2>&1
if errorlevel 1 (
  git remote add origin https://github.com/%GH_USER%/%REPO%.git
) else (
  git remote set-url origin https://github.com/%GH_USER%/%REPO%.git
)

gh repo view %GH_USER%/%REPO% >nul 2>&1
if errorlevel 1 (
  echo Creating repository %GH_USER%/%REPO% ...
  gh repo create %REPO% --public --source=. --remote=origin --description "Brain training puzzles - play anywhere, even offline"
)

echo Pushing to GitHub...
git push -u origin main

echo Enabling GitHub Pages (Actions workflow)...
gh api -X PUT repos/%GH_USER%/%REPO%/pages -f build_type=workflow 2>nul

echo.
echo ========================================
echo  Deployed! Your game will be live at:
echo  https://%GH_USER%.github.io/%REPO%/
echo ========================================
echo.
echo First deploy may take 1-2 minutes.
echo Check progress: https://github.com/%GH_USER%/%REPO%/actions
echo.
pause
