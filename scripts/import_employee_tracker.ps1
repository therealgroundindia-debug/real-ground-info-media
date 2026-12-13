param(
  [switch]$ConfirmUpload,
  [switch]$DryRun,
  [string]$WorkbookPath = "C:\Users\lenovo\Downloads\Real ground\RealGround_ID_Tracker (1).xlsx"
)

$ErrorActionPreference = "Stop"

if (-not $ConfirmUpload -and -not $DryRun) {
  throw "Pass -ConfirmUpload to authorize importing the local employee tracker."
}
if (-not (Test-Path -LiteralPath $WorkbookPath -PathType Leaf)) {
  throw "Employee tracker workbook was not found at the configured path."
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $repoRoot ".env"

function Get-DotEnvValue([string]$Name) {
  if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) { return $null }
  foreach ($line in [System.IO.File]::ReadAllLines($envPath)) {
    $match = [regex]::Match($line, "^\s*" + [regex]::Escape($Name) + "\s*=\s*(.*?)\s*$")
    if ($match.Success) {
      $value = $match.Groups[1].Value.Trim()
      if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
        $value = $value.Substring(1, $value.Length - 2)
      }
      return $value
    }
  }
  return $null
}

function Invoke-SupabaseRest([string]$Method, [string]$Url, $Body, [string]$Operation) {
  $parameters = @{
    Method      = $Method
    Uri         = $Url
    Headers     = $apiHeaders
    TimeoutSec  = 45
    ErrorAction = "Stop"
  }
  if ($Method -eq "POST") {
    $parameters.Headers = $apiHeaders.Clone()
    $parameters.Headers["Prefer"] = "return=representation"
  }
  if ($null -ne $Body) {
    $parameters.ContentType = "application/json"
    $parameters.Body = ConvertTo-Json -InputObject $Body -Depth 6 -Compress
  }
  try {
    return Invoke-RestMethod @parameters
  } catch {
    $status = "unknown"
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      $status = [string]$_.Exception.Response.StatusCode
    }
    throw "Supabase $Operation failed (HTTP $status). Confirm the employee migration and credentials; the response body was withheld."
  }
}

function Read-ZipXml([System.IO.Compression.ZipArchive]$Archive, [string]$EntryPath) {
  $entry = $Archive.GetEntry($EntryPath)
  if (-not $entry) { throw "Workbook is missing a required Excel component." }
  $stream = $entry.Open()
  try {
    $xml = New-Object System.Xml.XmlDocument
    $xml.Load($stream)
    return $xml
  } finally {
    $stream.Dispose()
  }
}

function Get-CellText($Cell, [string[]]$SharedStrings) {
  if (-not $Cell) { return "" }
  $type = $Cell.GetAttribute("t")
  if ($type -eq "inlineStr") {
    $inline = $Cell.SelectSingleNode("./*[local-name()='is']")
    if ($inline) { return [string]$inline.InnerText }
    return ""
  }
  $valueNode = $Cell.SelectSingleNode("./*[local-name()='v']")
  if (-not $valueNode) { return "" }
  $value = [string]$valueNode.InnerText
  if ($type -eq "s") {
    $index = [int]$value
    if ($index -lt 0 -or $index -ge $SharedStrings.Count) {
      throw "Workbook contains an invalid shared-string reference."
    }
    return [string]$SharedStrings[$index]
  }
  return $value
}

function Upload-PrivatePhoto([string]$ObjectPath, [byte[]]$Bytes, [string]$ContentType) {
  $encodedPath = ($ObjectPath -split "/" | ForEach-Object { [Uri]::EscapeDataString($_) }) -join "/"
  $request = [System.Net.HttpWebRequest]::Create("$supabaseUrl/storage/v1/object/employee-photos/$encodedPath")
  $request.Method = "POST"
  $request.ContentType = $ContentType
  $request.ContentLength = $Bytes.Length
  $request.Headers["apikey"] = $secretKey
  $request.Headers["Authorization"] = "Bearer $secretKey"
  $request.Headers["x-upsert"] = "true"
  $request.Timeout = 45000
  $request.ReadWriteTimeout = 45000

  $requestStream = $request.GetRequestStream()
  try {
    $requestStream.Write($Bytes, 0, $Bytes.Length)
  } finally {
    $requestStream.Dispose()
  }
  try {
    $response = $request.GetResponse()
    $response.Dispose()
  } catch {
    $status = "unknown"
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      $status = [string]$_.Exception.Response.StatusCode
    }
    throw "Private photo upload failed (HTTP $status). Confirm the employee migration and private bucket; response details were withheld."
  }
}

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12
$archive = [System.IO.Compression.ZipFile]::OpenRead($WorkbookPath)
try {
  $sharedStrings = @()
  if ($archive.GetEntry("xl/sharedStrings.xml")) {
    $sharedXml = Read-ZipXml $archive "xl/sharedStrings.xml"
    foreach ($item in $sharedXml.SelectNodes("//*[local-name()='si']")) {
      $sharedStrings += [string]$item.InnerText
    }
  }

  $sheetXml = Read-ZipXml $archive "xl/worksheets/sheet1.xml"
  $rowsByNumber = @{}
  foreach ($row in $sheetXml.SelectNodes("//*[local-name()='sheetData']/*[local-name()='row']")) {
    $rowNumber = [int]$row.GetAttribute("r")
    $cells = @{}
    foreach ($cell in $row.SelectNodes("./*[local-name()='c']")) {
      $reference = $cell.GetAttribute("r")
      $column = [regex]::Match($reference, "^[A-Z]+").Value
      if ($column) { $cells[$column] = Get-CellText $cell $sharedStrings }
    }
    $rowsByNumber[$rowNumber] = $cells
  }

  $photoByRow = @{}
  if ($archive.GetEntry("xl/drawings/drawing1.xml") -and $archive.GetEntry("xl/drawings/_rels/drawing1.xml.rels")) {
    $drawingXml = Read-ZipXml $archive "xl/drawings/drawing1.xml"
    $drawingRels = Read-ZipXml $archive "xl/drawings/_rels/drawing1.xml.rels"
    $mediaByRelationship = @{}
    foreach ($relationship in $drawingRels.SelectNodes("//*[local-name()='Relationship']")) {
      $mediaByRelationship[$relationship.GetAttribute("Id")] = [System.IO.Path]::GetFileName($relationship.GetAttribute("Target").Replace("/", "\"))
    }
    foreach ($anchor in $drawingXml.SelectNodes("//*[local-name()='oneCellAnchor' or local-name()='twoCellAnchor']")) {
      $fromRow = $anchor.SelectSingleNode("./*[local-name()='from']/*[local-name()='row']")
      $picture = $anchor.SelectSingleNode(".//*[local-name()='blip']")
      if (-not $fromRow -or -not $picture) { continue }
      $relationshipId = $picture.GetAttribute("embed", "http://schemas.openxmlformats.org/officeDocument/2006/relationships")
      if ($mediaByRelationship.ContainsKey($relationshipId)) {
        $photoByRow[[int]$fromRow.InnerText + 1] = $mediaByRelationship[$relationshipId]
      }
    }
  }

  $records = @()
  foreach ($rowNumber in ($rowsByNumber.Keys | Sort-Object { [int]$_ })) {
    if ([int]$rowNumber -lt 4) { continue }
    $cells = $rowsByNumber[$rowNumber]
    $serial = ([string]$cells["A"]).Trim()
    $name = ([string]$cells["C"]).Trim()
    if (-not $serial -or -not $name) { continue }
    $records += [pscustomobject]@{
      Row = [int]$rowNumber
      Data = @{
        serial_no        = $serial
        full_name        = $name
        designation      = ([string]$cells["D"]).Trim()
        blood_group      = ([string]$cells["E"]).Trim()
        emergency_contact = ([string]$cells["F"]).Trim()
      }
    }
  }
  if ($records.Count -eq 0) { throw "No employee rows were found in the expected worksheet columns." }
  if ($DryRun) {
    $validatedPhotos = 0
    foreach ($item in $records) {
      if (-not $photoByRow.ContainsKey([int]$item.Row)) { continue }
      $mediaName = [string]$photoByRow[[int]$item.Row]
      $extension = [System.IO.Path]::GetExtension($mediaName).ToLowerInvariant()
      if ($extension -notin @(".png", ".webp", ".jpg", ".jpeg")) {
        throw "Workbook contains a photo format that is not allowed by the private bucket."
      }
      $photoEntry = $archive.GetEntry("xl/media/$mediaName")
      if (-not $photoEntry) { throw "Workbook photo data is missing for an employee row." }
      if ($photoEntry.Length -gt 5242880) { throw "A workbook photo exceeds the private bucket's 5 MB limit." }
      $validatedPhotos++
    }
    Write-Output ("Dry run passed: {0} employee rows and {1} supported embedded photos found. No data was uploaded." -f $records.Count, $validatedPhotos)
    return
  }

  if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
    throw "A local .env file is required. Set the Supabase URL and server-only secret key there."
  }
  $supabaseUrl = Get-DotEnvValue "SUPABASE_URL"
  if (-not $supabaseUrl) { $supabaseUrl = Get-DotEnvValue "VITE_SUPABASE_URL" }
  $secretKey = Get-DotEnvValue "SUPABASE_SECRET_KEY"
  if (-not $secretKey) { $secretKey = Get-DotEnvValue "SUPABASE_SERVICE_ROLE_KEY" }
  if (-not $supabaseUrl -or -not $secretKey) {
    throw "The local .env must define SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)."
  }
  $supabaseUrl = $supabaseUrl.TrimEnd("/")
  $apiHeaders = @{
    apikey        = $secretKey
    Authorization = "Bearer $secretKey"
  }

  # Fail early if the migration/table is not ready, before uploading any photos.
  $healthUrl = "$supabaseUrl/rest/v1/employee_records?select=id&limit=1"
  $null = Invoke-SupabaseRest "GET" $healthUrl $null "employee table check"

  $photoCount = 0
  foreach ($item in $records) {
    $serialFilter = [Uri]::EscapeDataString([string]$item.Data.serial_no)
    $lookupUrl = "$supabaseUrl/rest/v1/employee_records?select=id&serial_no=eq.$serialFilter"
    $existing = @(Invoke-SupabaseRest "GET" $lookupUrl $null "employee lookup")
    if ($existing.Count -gt 1) { throw "Multiple records share a tracker serial number; resolve duplicates before importing." }

    if ($existing.Count -eq 1) {
      $employeeId = [string]$existing[0].id
      $null = Invoke-SupabaseRest "PATCH" "$supabaseUrl/rest/v1/employee_records?id=eq.$([Uri]::EscapeDataString($employeeId))" $item.Data "employee update"
    } else {
      $created = Invoke-SupabaseRest "POST" "$supabaseUrl/rest/v1/employee_records" $item.Data "employee insert"
      if ($created -is [array]) { $created = $created[0] }
      $employeeId = [string]$created.id
      if (-not $employeeId) { throw "Supabase created an employee record but did not return its identifier." }
    }
    $recordUrl = "$supabaseUrl/rest/v1/employee_records?id=eq.$([Uri]::EscapeDataString($employeeId))"

    if ($photoByRow.ContainsKey([int]$item.Row)) {
      $mediaName = [string]$photoByRow[[int]$item.Row]
      $extension = [System.IO.Path]::GetExtension($mediaName).ToLowerInvariant()
      $contentType = switch ($extension) {
        ".png" { "image/png"; break }
        ".webp" { "image/webp"; break }
        ".jpg" { "image/jpeg"; break }
        ".jpeg" { "image/jpeg"; break }
        default { throw "Workbook contains a photo format that is not allowed by the private bucket." }
      }
      $photoEntry = $archive.GetEntry("xl/media/$mediaName")
      if (-not $photoEntry) { throw "Workbook photo data is missing for an employee row." }
      $photoStream = $photoEntry.Open()
      $memory = New-Object System.IO.MemoryStream
      try {
        $photoStream.CopyTo($memory)
        $photoBytes = $memory.ToArray()
      } finally {
        $photoStream.Dispose()
        $memory.Dispose()
      }
      if ($photoBytes.Length -gt 5242880) { throw "A workbook photo exceeds the private bucket's 5 MB limit." }

      $photoPath = "$employeeId/photo$extension"
      Upload-PrivatePhoto $photoPath $photoBytes $contentType
      $photoUpdate = @{
        photo_path = $photoPath
        updated_at = [DateTime]::UtcNow.ToString("o")
      }
      $null = Invoke-SupabaseRest "PATCH" $recordUrl $photoUpdate "employee photo reference update"
      $photoCount++
    }
  }

  Write-Output ("Import completed: {0} employee records processed and {1} private photos uploaded or refreshed." -f $records.Count, $photoCount)
} finally {
  $archive.Dispose()
}
