# Reads currently playing / paused media via Windows SMTC (WinRT)
# Outputs a single JSON object to stdout (or nothing if no session is active)
$ErrorActionPreference = 'SilentlyContinue'

Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null

function Await-WinRT($WinRtTask, $ResultType) {
    $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() |
        Where-Object {
            $_.Name -eq 'AsTask' -and
            $_.GetParameters().Count -eq 1 -and
            $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
        })[0]
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    return $netTask.Result
}

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null

$mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
if (-not $mgr) { exit 0 }

$session = $mgr.GetCurrentSession()
if (-not $session) { exit 0 }

$info = $session.GetPlaybackInfo()
$media = Await-WinRT ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
$timeline = $session.GetTimelineProperties()

if (-not $media -or -not $media.Title) { exit 0 }

$playing = ($info.PlaybackStatus -eq [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionPlaybackStatus]::Playing)
$out = @{
    title      = $media.Title
    artist     = $media.Artist
    album      = $media.AlbumTitle
    source     = $session.SourceAppUserModelId
    playing    = $playing
    durationMs = [int64]$timeline.EndTime.TotalMilliseconds
    positionMs = [int64]$timeline.Position.TotalMilliseconds
}

$out | ConvertTo-Json -Compress
