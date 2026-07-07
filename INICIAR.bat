@echo off
echo =========================================
echo   BarberShop - Iniciando o sistema...
echo =========================================
echo.

echo [1/2] Iniciando o Backend (API)...
start "BarberShop API" cmd /k "cd /d "%~dp0BarberShop.API" && dotnet run --urls http://localhost:7000"

echo Aguardando o backend iniciar (10 segundos)...
timeout /t 10 /nobreak > nul

echo [2/2] Iniciando o Frontend...
start "BarberShop Frontend" cmd /k "cd /d "%~dp0barbershop-frontend" && npm run dev"

echo.
echo =========================================
echo   Sistema iniciado com sucesso!
echo.
echo   Frontend: http://localhost:5173
echo   Backend:  http://localhost:7000
echo   Swagger:  http://localhost:7000/swagger
echo =========================================
echo.
echo Abrindo o navegador...
timeout /t 5 /nobreak > nul
start http://localhost:5173
