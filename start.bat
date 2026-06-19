@echo off
title SmartPOS Enterprise
cd /d "%~dp0"
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found. Please install Node.js from https://nodejs.org
    pause
    exit /b 1
)
start "" electron .
