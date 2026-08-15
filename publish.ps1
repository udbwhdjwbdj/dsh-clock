# dsh-clock 发布脚本：npm + GitHub 一键发布
# 前置：已安装 gh CLI 并登录（gh auth login），npm 已登录（npm adduser）
# 用法：pwsh -File publish.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "==> 1/4 检查 npm 登录态" -ForegroundColor Cyan
npm whoami
if ($LASTEXITCODE -ne 0) {
  Write-Host "未登录 npm，先执行: npm adduser" -ForegroundColor Yellow
  exit 1
}

Write-Host "==> 2/4 检查 GitHub 登录态" -ForegroundColor Cyan
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  Write-Host "未安装 gh CLI，请先: winget install GitHub.cli 然后 gh auth login" -ForegroundColor Yellow
  exit 1
}
gh auth status

Write-Host "==> 3/4 发布到 npm" -ForegroundColor Cyan
npm publish

Write-Host "==> 4/4 推送 GitHub" -ForegroundColor Cyan
if (-not (Test-Path .git)) {
  gh repo create dsh-clock --public --source . --push
} else {
  git add -A
  git commit -m "release: dsh-clock v0.1.0 省钱时钟"
  git push origin main
}

Write-Host "发布完成 ✅" -ForegroundColor Green
