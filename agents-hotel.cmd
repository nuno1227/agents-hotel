@echo off
setlocal
if /i "%~1"=="--version" (
  echo Agents Hotel 0.8.0
  exit /b 0
)
pushd "%~dp0" || exit /b 1
py -3 -X utf8 "Agents Hotel.pyw"
set "result=%errorlevel%"
popd
exit /b %result%
