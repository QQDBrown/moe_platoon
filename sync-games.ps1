<#
.SYNOPSIS
  Syncs the latest builds of Moe Platoon (chibi-tank-game) and Kurogane // Zero (neon-ronin)
  into the QQDBROWN ARCADE repo while preserving the in-game Return-to-Arcade links.
#>
param(
    [string]$MoeSource = "C:\Users\12292\.gemini\antigravity\scratch\chibi-tank-game",
    [string]$KuroganeSource = "C:\Users\12292\.gemini\antigravity\scratch\neon-ronin"
)

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot

function Sync-Folder($Src, $Dst, $Files) {
    if (-not (Test-Path $Src)) {
        Write-Warning "Source not found: $Src"
        return
    }
    New-Item -ItemType Directory -Force -Path $Dst | Out-Null
    foreach ($item in $Files) {
        $srcPath = Join-Path $Src $item
        $dstPath = Join-Path $Dst $item
        if (Test-Path $srcPath -PathType Container) {
            if (Test-Path $dstPath) { Remove-Item -Recurse -Force $dstPath }
            Copy-Item -Recurse -Force $srcPath $dstPath
        } elseif (Test-Path $srcPath -PathType Leaf) {
            Copy-Item -Force $srcPath $dstPath
        }
    }
}

Write-Host "Syncing Moe Platoon..."
$moeDst = Join-Path $Root "games\moe-platoon"
Sync-Folder $MoeSource $moeDst @("index.html", "styles.css", "src", "vendor")

# Re-inject Return-to-Arcade links in Moe Platoon
$moeHtmlPath = Join-Path $moeDst "index.html"
$moeHtml = Get-Content -Raw -Encoding UTF8 $moeHtmlPath
if ($moeHtml -notmatch 'arcade-return-btn') {
    $moeHtml = $moeHtml -replace '(<button class="plate-btn btn-steel hidden" id="btn-title-reset"[^>]*>NEW CAMPAIGN</button>)', "`$1`r`n        <a class=`"plate-btn btn-steel arcade-return-btn`" href=`"../../`" title=`"Return to QQDBROWN Arcade`">◀ ARCADE</a>"
}
if ($moeHtml -notmatch 'seg-link') {
    $moeHtml = $moeHtml -replace '(<button class="seg-opt" id="btn-cfg-title">TITLE</button>)', "`$1`r`n        <a class=`"seg-opt seg-link`" href=`"../../`" title=`"Return to QQDBROWN Arcade`">ARCADE</a>"
}
Set-Content -Path $moeHtmlPath -Value $moeHtml -Encoding UTF8 -NoNewline

$moeCssPath = Join-Path $moeDst "styles.css"
$moeCss = Get-Content -Raw -Encoding UTF8 $moeCssPath
if ($moeCss -notmatch 'a\.plate-btn') {
    $moeCss += "`r`na.plate-btn { text-decoration: none; }`r`na.seg-opt { text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }`r`n"
    Set-Content -Path $moeCssPath -Value $moeCss -Encoding UTF8 -NoNewline
}

Write-Host "Syncing Kurogane // Zero..."
$kuroDst = Join-Path $Root "games\kurogane-zero"
Sync-Folder $KuroganeSource $kuroDst @("index.html", "style.css", "src", "vendor")

# Re-inject Return-to-Arcade links in Kurogane Zero
$kuroHtmlPath = Join-Path $kuroDst "index.html"
$kuroHtml = Get-Content -Raw -Encoding UTF8 $kuroHtmlPath
if ($kuroHtml -notmatch 'arcade-corner-link') {
    $kuroHtml = $kuroHtml -replace '(<div id="title-screen" class="overlay">)', "`$1`r`n    <a class=`"cyber-btn secondary arcade-corner-link`" href=`"../../`" title=`"Return to QQDBROWN Arcade`">◀ ARCADE</a>"
}
if ($kuroHtml -notmatch 'btn-restart-pause"[^>]*>RESTART RUN</button>\s*<a') {
    $kuroHtml = $kuroHtml -replace '(<button id="btn-restart-pause" class="cyber-btn secondary">RESTART RUN</button>)', "`$1`r`n        <a class=`"cyber-btn secondary`" href=`"../../`" title=`"Return to QQDBROWN Arcade`">◀ ARCADE</a>"
}
if ($kuroHtml -notmatch 'btn-retry"[^>]*>REBOOT // RETRY</button>\s*<a') {
    $kuroHtml = $kuroHtml -replace '(<button id="btn-retry" class="cyber-btn">REBOOT // RETRY</button>)', "`$1`r`n        <a class=`"cyber-btn secondary`" href=`"../../`" title=`"Return to QQDBROWN Arcade`">◀ ARCADE</a>"
}
Set-Content -Path $kuroHtmlPath -Value $kuroHtml -Encoding UTF8 -NoNewline

$kuroCssPath = Join-Path $kuroDst "style.css"
$kuroCss = Get-Content -Raw -Encoding UTF8 $kuroCssPath
if ($kuroCss -notmatch '\.arcade-corner-link') {
    $kuroCss += "`r`na.cyber-btn { display: inline-flex; align-items: center; justify-content: center; text-decoration: none; }`r`n.arcade-corner-link { position: absolute; top: 18px; left: 20px; z-index: 6; }`r`n"
    Set-Content -Path $kuroCssPath -Value $kuroCss -Encoding UTF8 -NoNewline
}

Write-Host "Done! Review with 'git status' and push to publish."
