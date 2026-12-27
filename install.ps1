# Installs Life Mentor Agent on Windows, for the user who runs it (no administrator rights needed):
#   irm https://raw.githubusercontent.com/poyrazavsever/life-mentor-agent/main/install.ps1 | iex
# Running it again is safe: it keeps your notes, settings, and password.
& {
  $ErrorActionPreference = 'Stop'
  $dir = if ($env:LIFE_MENTOR_DIR) { $env:LIFE_MENTOR_DIR } else { Join-Path $HOME 'life-mentor' }
  $source = if ($env:LIFE_MENTOR_SOURCE) { $env:LIFE_MENTOR_SOURCE } else { 'https://github.com/poyrazavsever/life-mentor-agent.git' }
  $branch = if ($env:LIFE_MENTOR_BRANCH) { $env:LIFE_MENTOR_BRANCH } else { 'main' }
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git is needed. Get it from https://git-scm.com and run this again.' }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 22 or newer is needed. Get it from https://nodejs.org and run this again.' }
  if ([int]((node -v).TrimStart('v').Split('.')[0]) -lt 22) { throw "Node.js 22 or newer is needed; this is $(node -v). Get it from https://nodejs.org and run this again." }
  if (Test-Path (Join-Path $dir 'apps\cli\package.json')) { Write-Host "Using the install in $dir" }
  elseif ((Test-Path $dir) -and (Get-ChildItem -Force $dir)) { throw "$dir already holds something else. Name another folder with LIFE_MENTOR_DIR." }
  else {
    Write-Host "Downloading to $dir"
    git clone --quiet --branch $branch --single-branch $source $dir
    if ($LASTEXITCODE -ne 0) { throw 'The download failed.' }
  }
  Push-Location $dir
  try {
    if (-not (Test-Path 'apps\mcp\dist\http.js') -or -not (Test-Path 'node_modules')) {
      Write-Host 'Building (about a minute)'
      npm.cmd ci --no-audit --no-fund
      if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
      npm.cmd run build
      if ($LASTEXITCODE -ne 0) { throw 'The build failed.' }
    }
    node apps/cli/dist/index.js setup --config (Join-Path $dir 'life-mentor.config.json')
  } finally { Pop-Location }
}
