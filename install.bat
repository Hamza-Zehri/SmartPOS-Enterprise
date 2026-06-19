@echo off
title SmartPOS Enterprise - Installation
echo.
echo ============================================
echo   SmartPOS Enterprise Pakistan Edition
echo   Installation Script
echo ============================================
echo.

echo [1/4] Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found. Please install Node.js v18+ from https://nodejs.org
    pause
    exit /b 1
)
echo Node.js found.

echo [2/4] Installing dependencies...
npm install --production 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies.
    pause
    exit /b 1
)

echo [3/4] Building application...
npm run build 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Build failed.
    pause
    exit /b 1
)

echo [4/4] Creating Windows installer...
npm run build:win 2>&1

echo.
echo ============================================
echo   Installation Complete!
echo   Check dist-installer folder for .exe
echo ============================================
pause
