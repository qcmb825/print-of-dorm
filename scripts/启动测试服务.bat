@echo off
setlocal
title 打印服务 —— 本地测试启动（不启动 QQ 机器人）
rem 与「启动服务.bat」完全同一套流程（预览服务 + 网页服务），只是不启动 LLBot / printbot。
rem 适合本地开发与测试：不需要 QQ 授权 token、不需要 QQ 客户端。
call "%~dp0启动服务.bat" noqq
exit /b %errorlevel%
