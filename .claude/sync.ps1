# Envia automaticamente as alterações do projeto para o GitHub.
# Chamado pelo hook PostToolUse em .claude/settings.json depois de cada edição.
$ErrorActionPreference = 'SilentlyContinue'
$git = 'C:\Program Files\Git\cmd\git.exe'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)

& $git add -A
& $git diff --cached --quiet
if ($LASTEXITCODE -eq 0) { exit 0 }  # nada mudou

$quando = Get-Date -Format 'dd/MM/yyyy HH:mm'
& $git commit -q -m "Atualização automática ($quando)"
& $git push -q origin main
exit 0
