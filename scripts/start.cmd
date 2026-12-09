@echo off
cd /d "%~dp0.."
if not exist .env (
  echo Missing .env - copy .env.example to .env and set APP_SECRET
  exit /b 1
)
node --env-file-if-exists=.env src/server.js
