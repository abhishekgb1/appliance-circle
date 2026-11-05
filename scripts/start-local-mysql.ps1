$ErrorActionPreference = 'Stop'

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$mysqlCommand = Get-Command mysqld.exe -ErrorAction SilentlyContinue
$mysqlPath = if ($mysqlCommand) {
  $mysqlCommand.Source
} else {
  Join-Path $env:ProgramFiles 'MySQL\MySQL Server 8.0\bin\mysqld.exe'
}

if (-not (Test-Path -LiteralPath $mysqlPath)) {
  throw 'MySQL Server 8 was not found. Install it or add mysqld.exe to PATH.'
}

$mysqlHome = Split-Path (Split-Path $mysqlPath)
$dataDirectory = Join-Path $projectRoot '.local\mysql-data'
$temporaryDirectory = Join-Path $projectRoot '.local\mysql-tmp'

if (-not (Test-Path -LiteralPath (Join-Path $dataDirectory 'mysql'))) {
  throw 'Local database files are missing. Follow VS_CODE_SETUP.md to initialize MySQL.'
}

New-Item -ItemType Directory -Path $temporaryDirectory -Force | Out-Null
& $mysqlPath --no-defaults `
  "--basedir=$mysqlHome" `
  "--datadir=$dataDirectory" `
  "--tmpdir=$temporaryDirectory" `
  "--plugin-dir=$mysqlHome\lib\plugin" `
  "--lc-messages-dir=$mysqlHome\share" `
  --bind-address=127.0.0.1 `
  --port=3306 `
  --mysqlx=0 `
  --console
