@echo off
setlocal
if /i "%~1"=="--version" (
  echo Agents Hotel 0.8.1
  exit /b 0
)
pushd "%~dp0" || exit /b 1
if /i "%~1"=="--antigravity" set "AGENTS_HOTEL_HOST=antigravity"
py -3 -X utf8 "Agents Hotel.pyw"
set "result=%errorlevel%"
popd
exit /b %result%
