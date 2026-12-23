#Requires -Version 5.1
# Save the dedicated Neon URL and a stable Laravel key with Windows account encryption.
$ErrorActionPreference = 'Stop'
$target = Join-Path $PSScriptRoot '../.qurve-hosting.xml'
if (Test-Path -LiteralPath $target) { throw 'Qurve hosting is already configured. Refusing to overwrite the existing key.' }

$dbSecret = Read-Host 'Paste the DIRECT Qurve Neon PostgreSQL URL (hidden)' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($dbSecret)
try {
    $raw = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    $uri = $null
    if (-not [Uri]::TryCreate($raw, [UriKind]::Absolute, [ref]$uri)) { throw 'Enter a valid PostgreSQL URL.' }
    if ($uri.Scheme -notin @('postgres', 'postgresql') -or -not $uri.Host.EndsWith('.neon.tech') -or -not $uri.UserInfo -or $uri.Query -notmatch 'sslmode=(require|verify-full)') {
        throw 'Use the Neon PostgreSQL URL with a username, password, and sslmode=require or verify-full.'
    }
    if ($uri.Host.Contains('-pooler.')) { throw 'Choose the Direct connection, not the pooled URL, for schema migrations.' }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    $raw = $null
}

$keyBytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $rng.GetBytes($keyBytes)
    $appKey = 'base64:' + [Convert]::ToBase64String($keyBytes)
} finally {
    $rng.Dispose()
    [Array]::Clear($keyBytes, 0, $keyBytes.Length)
}

[pscustomobject]@{
    DatabaseUrl = $dbSecret
    AppKey = ConvertTo-SecureString $appKey -AsPlainText -Force
} | Export-Clixml -LiteralPath $target
$appKey = $null
Write-Host 'Saved with Windows account encryption outside Git. Tell Codex: Qurve hosting configured.'
