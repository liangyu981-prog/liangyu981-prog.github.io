$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = $null

for ($port = 8000; $port -le 8019; $port++) {
    try {
        $listener = [System.Net.Sockets.TcpListener]::new(
            [System.Net.IPAddress]::Loopback,
            $port
        )
        $listener.Start()
        break
    } catch {
        $listener = $null
    }
}

if ($null -eq $listener) {
    Write-Host "No available local port in the range 8000-8019."
    Read-Host "Press Enter to close"
    exit 1
}

$port = $listener.LocalEndpoint.Port
$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm" = "text/html; charset=utf-8"
    ".css" = "text/css; charset=utf-8"
    ".js" = "text/javascript; charset=utf-8"
    ".mjs" = "text/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png" = "image/png"
    ".gif" = "image/gif"
    ".jpg" = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".webp" = "image/webp"
    ".svg" = "image/svg+xml"
    ".mp3" = "audio/mpeg"
    ".wav" = "audio/wav"
    ".ttf" = "font/ttf"
    ".woff" = "font/woff"
    ".woff2" = "font/woff2"
    ".wasm" = "application/wasm"
    ".task" = "application/octet-stream"
    ".tflite" = "application/octet-stream"
}

$url = "http://localhost:$port/index.html"
Write-Host "Offline game running at $url"
Write-Host "Keep this window open; press Ctrl+C to stop the server."
Start-Process $url

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = [System.IO.StreamReader]::new(
                $stream,
                [System.Text.Encoding]::ASCII,
                $false,
                1024,
                $true
            )
            $requestLine = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($requestLine)) {
                $client.Close()
                continue
            }

            $parts = $requestLine.Split(" ")
            $method = $parts[0]
            $requestTarget = $parts[1]
            $rangeHeader = $null
            while ($true) {
                $headerLine = $reader.ReadLine()
                if ([string]::IsNullOrEmpty($headerLine)) {
                    break
                }
                if ($headerLine -match "^(?i)Range:\s*(.+)$") {
                    $rangeHeader = $Matches[1].Trim()
                }
            }

            $uri = [System.Uri]::new("http://localhost$requestTarget")
            $relativePath = [System.Uri]::UnescapeDataString($uri.AbsolutePath)
            $relativePath = $relativePath.TrimStart("/").Replace("/", "\")
            if ([string]::IsNullOrWhiteSpace($relativePath)) {
                $relativePath = "index.html"
            }

            $fullPath = [System.IO.Path]::GetFullPath(
                [System.IO.Path]::Combine($root, $relativePath)
            )
            $rootPrefix = $root.TrimEnd("\") + "\"
            if (
                -not $fullPath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or
                -not [System.IO.File]::Exists($fullPath)
            ) {
                $body = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
                $headers = "HTTP/1.1 404 Not Found`r`n" +
                    "Content-Length: $($body.Length)`r`n" +
                    "Content-Type: text/plain; charset=utf-8`r`n" +
                    "Connection: close`r`n`r`n"
                $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
                $stream.Write($headerBytes, 0, $headerBytes.Length)
                if ($method -ne "HEAD") {
                    $stream.Write($body, 0, $body.Length)
                }
                $reader.Dispose()
                $client.Close()
                continue
            }

            $file = [System.IO.File]::OpenRead($fullPath)
            $size = $file.Length
            $start = [int64]0
            $end = $size - 1
            $status = "200 OK"

            if ($rangeHeader -and $rangeHeader -match "^bytes=(\d*)-(\d*)") {
                $rangeStart = $Matches[1]
                $rangeEnd = $Matches[2]
                if ($rangeStart) {
                    $start = [int64]$rangeStart
                } elseif ($rangeEnd) {
                    $start = [Math]::Max([int64]0, $size - [int64]$rangeEnd)
                }
                if ($rangeEnd) {
                    $end = [Math]::Min([int64]$rangeEnd, $size - 1)
                }
                if ($start -le $end -and $start -lt $size) {
                    $status = "206 Partial Content"
                } else {
                    $status = "416 Range Not Satisfiable"
                    $start = 0
                    $end = -1
                }
            }

            $contentLength = if ($end -ge $start) { $end - $start + 1 } else { 0 }
            $extension = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
            $contentType = if ($mimeTypes.ContainsKey($extension)) {
                $mimeTypes[$extension]
            } else {
                "application/octet-stream"
            }
            $headers = "HTTP/1.1 $status`r`n" +
                "Content-Length: $contentLength`r`n" +
                "Content-Type: $contentType`r`n" +
                "Accept-Ranges: bytes`r`n" +
                "Cache-Control: no-cache`r`n" +
                "Connection: close`r`n"
            if ($status -eq "206 Partial Content") {
                $headers += "Content-Range: bytes $start-$end/$size`r`n"
            } elseif ($status -eq "416 Range Not Satisfiable") {
                $headers += "Content-Range: bytes */$size`r`n"
            }
            $headers += "`r`n"

            $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
            $stream.Write($headerBytes, 0, $headerBytes.Length)
            if ($method -ne "HEAD" -and $contentLength -gt 0) {
                $file.Seek($start, [System.IO.SeekOrigin]::Begin) | Out-Null
                $buffer = New-Object byte[] 65536
                $remaining = $contentLength
                while ($remaining -gt 0) {
                    $toRead = [Math]::Min($buffer.Length, [int]$remaining)
                    $read = $file.Read($buffer, 0, $toRead)
                    if ($read -le 0) {
                        break
                    }
                    $stream.Write($buffer, 0, $read)
                    $remaining -= $read
                }
            }
            $file.Dispose()
            $reader.Dispose()
            $client.Close()
        } catch {
            Write-Error $_
            try { $client.Close() } catch {}
        }
    }
} finally {
    $listener.Stop()
}
