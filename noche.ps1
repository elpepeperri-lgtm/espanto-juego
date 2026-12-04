# noche.ps1 - deja a Claude Code trabajando solo en ESPANTO durante la noche.
# Uso:  powershell -ExecutionPolicy Bypass -File .\noche.ps1
# Para pararlo antes: Ctrl+C en esta ventana (o crea el archivo logs\PARAR).
$ErrorActionPreference = 'Continue'
$Proyecto = $PSScriptRoot
Set-Location $Proyecto
New-Item -ItemType Directory -Force "$Proyecto\logs" | Out-Null
$Log = "$Proyecto\logs\noche.log"
function Escribir($t) { $l = "[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $t; Add-Content -Path $Log -Value $l -Encoding utf8; Write-Host $l }

# --- hora de parar: las 8:00 a. m. siguientes ---
$Fin = (Get-Date).Date.AddHours(8)
if ((Get-Date) -ge $Fin) { $Fin = $Fin.AddDays(1) }
Escribir "=== Empieza la noche. Paro a las $($Fin.ToString('dd/MM HH:mm')) ==="

# --- el programa claude: primero el del PATH, si no, el que trae la app de escritorio ---
$Claude = (Get-Command claude -ErrorAction SilentlyContinue).Source
if (-not $Claude) {
  $Claude = Get-ChildItem "$env:LOCALAPPDATA\Claude-Data" -Recurse -Filter claude.exe -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match 'claude-code' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $Claude) { Escribir "No encontré claude.exe. Abre la app de Claude una vez y vuelve a intentar."; exit 1 }
Escribir "Uso: $Claude"
$auth = (& $Claude auth status 2>$null | Out-String)
if ($auth -notmatch '"loggedIn":\s*true') { Escribir "Claude no tiene sesión iniciada en la terminal. Corre una vez: & `"$Claude`" auth login"; exit 1 }

# --- permisos: solo los que tú revisaste y activaste ---
$Permisos = "$Proyecto\.claude\noche-permisos.json"
if (-not (Test-Path $Permisos)) {
  Escribir "Falta .claude\noche-permisos.json. Revisa .claude\noche-permisos.PROPUESTA.json y renómbralo (paso 1 de REPORTE/NOCHE.md)."
  exit 1
}

# --- servidor local del juego (si no está corriendo) ---
$Servidor = $null
try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://127.0.0.1:8080/index.html | Out-Null; Escribir "Servidor local ya estaba en 8080" }
catch { $Servidor = Start-Process python -ArgumentList '-I', 'tools/devserver.py', '8080' -WorkingDirectory $Proyecto -WindowStyle Hidden -PassThru; Escribir "Servidor local arrancado (pid $($Servidor.Id))"; Start-Sleep 2 }

# --- la sesión: la primera vez se bifurca la sesión de hoy (conserva todo lo hablado); después se sigue esa misma ---
$SesionHoy = '6131dc72-495b-4e4c-b473-6c3e974e18ca'
$ArchivoSesion = "$Proyecto\logs\noche-sesion.txt"
$Sesion = if (Test-Path $ArchivoSesion) { (Get-Content $ArchivoSesion -Raw).Trim() } else { '' }

$Orden = @'
Modo nocturno autónomo de ESPANTO. Lee NOCHE.md (las reglas y el pedido completo), PLAN.md y DECISIONES.md.
Haz la siguiente tarea sin marcar de PLAN.md con el ciclo: implementar -> probar con "node tools/captura.mjs" -> guardar capturas antes/después en capturas/noche/ -> criticarlas como director de arte exigente -> corregir -> verificar consola sin errores y fps -> commit. Marca la tarea con [x] en PLAN.md y anota decisiones en DECISIONES.md.
No preguntes nada: decide tú. No descargues nada. Publica (git push origin main) solo versiones que funcionen, al cerrar cada bloque grande.
Sigue con la siguiente tarea mientras te quede tiempo. Si no quedan tareas, o son más de las 7:40, escribe REPORTE_MAÑANA.md, haz commit y crea el archivo logs/TERMINADO.
'@
$Orden = ($Orden -split "`r?`n") -join ' '

$Intento = 0
while ($true) {
  if ((Get-Date) -ge $Fin) { Escribir "Son las 8:00. Paro."; break }
  if (Test-Path "$Proyecto\logs\TERMINADO") { Escribir "Todas las tareas terminadas."; break }
  if (Test-Path "$Proyecto\logs\PARAR") { Escribir "Encontré logs\PARAR. Paro."; Remove-Item "$Proyecto\logs\PARAR"; break }
  $Intento++
  $a = @('-p', $Orden, '--output-format', 'json', '--settings', $Permisos, '--permission-mode', 'dontAsk', '--permission-prompts', 'none')
  if ($Sesion) { $a += @('--resume', $Sesion) } else { $a += @('--resume', $SesionHoy, '--fork-session') }
  Escribir "Vuelta $Intento (sesión: $(if ($Sesion) { $Sesion } else { 'nueva desde la de hoy' }))"
  $Salida = "$Proyecto\logs\vuelta-$Intento.json"
  $p = Start-Process -FilePath $Claude -ArgumentList ($a | ForEach-Object { if ($_ -match '\s|"') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ } }) `
       -WorkingDirectory $Proyecto -NoNewWindow -PassThru -RedirectStandardOutput $Salida -RedirectStandardError "$Salida.err"
  # espera a que termine, pero no más allá de las 8:00
  while (-not $p.HasExited) {
    if ((Get-Date) -ge $Fin) { Escribir "Llegaron las 8:00 con Claude trabajando: lo detengo."; Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; break }
    Start-Sleep 20
  }
  $Texto = (Get-Content $Salida -Raw -ErrorAction SilentlyContinue) + (Get-Content "$Salida.err" -Raw -ErrorAction SilentlyContinue)
  try {
    $j = $Texto.Substring($Texto.IndexOf('{')) | ConvertFrom-Json
    if ($j.session_id -and -not $Sesion) { $Sesion = $j.session_id; Set-Content $ArchivoSesion $Sesion -Encoding utf8 }
    $Resumen = "$($j.result)"; if ($Resumen.Length -gt 400) { $Resumen = $Resumen.Substring(0, 400) + '...' }
    Escribir "Fin de vuelta $Intento. Error: $($j.is_error). $Resumen"
  } catch { Escribir "Fin de vuelta $Intento (salida no JSON): $($Texto.Substring(0, [Math]::Min(400, $Texto.Length)))" }
  # límite de uso: esperar 15-20 minutos y volver a intentar
  if ($Texto -match 'usage limit|limit reached|rate limit|hit your limit|429|quota|overloaded|resets') {
    $m = Get-Random -Minimum 15 -Maximum 21
    Escribir "Límite de uso. Espero $m minutos y reviso otra vez."
    $hasta = (Get-Date).AddMinutes($m); while ((Get-Date) -lt $hasta -and (Get-Date) -lt $Fin) { Start-Sleep 30 }
  } else { Start-Sleep 10 }
}
if ($Servidor) { Stop-Process -Id $Servidor.Id -Force -ErrorAction SilentlyContinue }
Escribir "=== Fin de la noche ==="
