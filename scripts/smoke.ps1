<#
  End-to-end check of a built Hearthdock on Windows.
  Launches the real app with a throwaway profile, takes screenshots of the real
  screen, records memory use, and fails if a window did not load or the UI logged
  an error.
#>
param(
  [Parameter(Mandatory)] [string] $Exe,
  [string] $Out = "smoke-output"
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Out | Out-Null
$Out = (Resolve-Path $Out).Path
$Exe = (Resolve-Path $Exe).Path
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
try { Set-DisplayResolution -Width 1600 -Height 900 -Force | Out-Null } catch { Write-Host "resolution unchanged: $_" }

function Save-Screen([string] $path) {
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bitmap = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bitmap.Dispose()
}

function Get-Tree([int] $root) {
  $all = Get-CimInstance Win32_Process
  $ids = [System.Collections.Generic.List[int]]::new(); $ids.Add($root)
  for ($i = 0; $i -lt $ids.Count; $i++) {
    $all | Where-Object { $_.ParentProcessId -eq $ids[$i] } | ForEach-Object { if (-not $ids.Contains([int]$_.ProcessId)) { $ids.Add([int]$_.ProcessId) } }
  }
  Get-Process -Id $ids -ErrorAction SilentlyContinue
}

function Widget($id, $kind, $x, $y, $w, $h, $config = @{}) {
  @{ id = $id; kind = $kind; x = $x; y = $y; width = $w; height = $h; config = $config }
}

$widgets = @(
  (Widget 'w-clock' 'clock' 40 70 280 150),
  (Widget 'w-calendar' 'calendar' 40 240 300 300),
  (Widget 'w-system' 'system' 360 70 300 260),
  (Widget 'w-todo' 'todo' 680 70 290 280 @{ tasks = @(@{ id = '1'; text = 'Try the launcher (Alt+Space)'; done = $false }, @{ id = '2'; text = 'Pin a folder to the dock'; done = $true }) }),
  (Widget 'w-notes' 'notes' 990 70 280 220 @{ text = 'Notes stay on this PC.' }),
  (Widget 'w-countdown' 'countdown' 360 350 300 180 @{ title = 'New Year'; target = '2027-01-01T00:00' }),
  (Widget 'w-media' 'media' 680 370 340 150),
  (Widget 'w-battery' 'battery' 1040 310 230 140),
  (Widget 'w-visualizer' 'visualizer' 1290 70 270 180)
)

$scenarios = @(
  @{ name = 'desktop'; open = ''; mode = 'dark'; widgets = $widgets; seconds = 45; expect = @('dock', 'island', 'topbar') + ($widgets | ForEach-Object { "widget-$($_.id)" }) },
  @{ name = 'settings'; open = 'settings'; mode = 'dark'; widgets = @(); seconds = 20; expect = @('dock', 'settings') },
  @{ name = 'launcher'; open = 'launcher'; mode = 'dark'; widgets = @(); seconds = 20; expect = @('dock', 'launcher') },
  @{ name = 'files-light'; open = 'files'; mode = 'light'; widgets = @(); seconds = 20; expect = @('dock', 'files') }
)

$summary = @()
$failed = $false
$desktop = [Environment]::GetFolderPath('Desktop')
New-Item -ItemType Directory -Force (Join-Path $desktop 'Sample folder') | Out-Null
Set-Content (Join-Path $desktop 'readme-sample.txt') 'Sample file created by the Hearthdock smoke test.'

foreach ($s in $scenarios) {
  $profileDir = Join-Path $Out "profile-$($s.name)"
  New-Item -ItemType Directory -Force $profileDir | Out-Null
  $config = @{
    version    = 1
    general    = @{ onboarded = $true }
    appearance = @{ mode = $s.mode; theme = 'ember' }
    dock       = @{ pins = @(@{ id = 'pin-sample'; kind = 'folder'; target = (Join-Path $desktop 'Sample folder'); label = 'Sample folder' }) }
    topbar     = @{ enabled = ($s.name -eq 'desktop') }
    widgets    = @{ instances = $s.widgets }
  }
  # Windows PowerShell and pwsh both write this without a byte-order mark.
  [IO.File]::WriteAllText((Join-Path $profileDir 'config.json'), ($config | ConvertTo-Json -Depth 8))
  $report = Join-Path $Out "report-$($s.name).json"
  $env:HEARTHDOCK_CONFIG_DIR = $profileDir
  $env:HEARTHDOCK_SMOKE_REPORT = $report
  $env:HEARTHDOCK_SMOKE_SECONDS = "$($s.seconds)"
  $env:HEARTHDOCK_SMOKE_OPEN = $s.open

  (New-Object -ComObject Shell.Application).MinimizeAll()
  Start-Sleep -Seconds 2
  $started = Get-Date
  $process = Start-Process -FilePath $Exe -PassThru
  # Sample well before the app's exit timer: the first process query can be slow.
  Start-Sleep -Seconds ($s.seconds - 12)
  $null = Get-CimInstance Win32_Process
  $memory = $null
  if (-not $process.HasExited) {
    Save-Screen (Join-Path $Out "$($s.name).png")
    $tree = @(Get-Tree $process.Id)
    $cpuBefore = ($tree | Measure-Object CPU -Sum).Sum
    Start-Sleep -Seconds 3
    $after = @(Get-Tree $process.Id)
    $cpuAfter = ($after | Measure-Object CPU -Sum).Sum
    $memory = @{
      processes    = $after.Count
      workingSetMB = [math]::Round(($after | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 1)
      privateMB    = [math]::Round(($after | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB, 1)
      # Percent of one core over a 3 s window.
      cpuPercent   = [math]::Round(($cpuAfter - $cpuBefore) / 3 * 100, 1)
    }
  }
  if (-not $process.WaitForExit(60000)) { $process.Kill(); throw "$($s.name): app did not exit" }
  if (-not (Test-Path $report)) { Write-Host "FAIL $($s.name): no report"; $failed = $true; continue }
  $r = Get-Content $report -Raw | ConvertFrom-Json
  $missing = @($s.expect | Where-Object { $r.ready -notcontains $_ })
  $problems = @()
  if ($missing.Count) { $problems += "windows not ready: $($missing -join ', ')" }
  if (@($r.frontendErrors).Count) { $problems += "ui errors: $($r.frontendErrors -join ' | ')" }
  if (-not $memory -or $memory.processes -lt 1) { $problems += 'no resource sample was taken' }
  if ($r.apps -lt 5) { $problems += "only $($r.apps) apps found ($($r.scanError))" }
  if ($problems.Count) { Write-Host "FAIL $($s.name): $($problems -join '; ')"; $failed = $true }
  else { Write-Host "PASS $($s.name)" }
  Write-Host (Get-Content $report -Raw)
  Write-Host "startup ms: $($r.readyAfterMs | ConvertTo-Json -Compress)"
  Write-Host "resources: $($memory | ConvertTo-Json -Compress)"
  $summary += @{ scenario = $s.name; passed = ($problems.Count -eq 0); windows = @($r.ready).Count; apps = $r.apps; resources = $memory }
}

$summary | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $Out 'summary.json')
$log = Join-Path $env:LOCALAPPDATA 'io.github.nho-nyc.hearthdock\logs'
if (Test-Path $log) { Copy-Item "$log\*" $Out -ErrorAction SilentlyContinue; Get-Content "$log\*.log" -Tail 60 }
if ($failed) { exit 1 }
