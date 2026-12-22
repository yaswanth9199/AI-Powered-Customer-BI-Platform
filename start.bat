@echo off
title AI-Powered Customer & Business Intelligence Platform
echo ===============================================================
echo   AI-Powered Customer & Business Intelligence Platform
echo   Running at http://127.0.0.1:8000
echo ===============================================================
if not exist "frontend\dist\index.html" (
    echo Building React frontend...
    pushd frontend
    call npm.cmd run build
    popd
)
start "" "http://127.0.0.1:8000"
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
