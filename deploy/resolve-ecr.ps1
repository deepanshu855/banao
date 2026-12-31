[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Artifacts,
    [Parameter(Mandatory)][string]$Version,
    [Parameter(Mandatory)][string]$OutputFile
)

$ErrorActionPreference = 'Stop'
$account = '334470936958'
$region = 'ap-south-1'
$registry = "$account.dkr.ecr.$region.amazonaws.com"
$expected = @('ai-orchaestration', 'notifications', 'auth', 'sandbox', 'router', 'agent', 'sync-agent', 'template', 'frontend')
$builds = (Get-Content -Raw -LiteralPath $Artifacts | ConvertFrom-Json).builds
if ($builds.Count -ne $expected.Count -or (Compare-Object $expected @($builds.imageName) -CaseSensitive)) {
    throw 'Expected one artifact for each of the nine production repositories.'
}

$resolved = foreach ($build in $builds) {
    $repository = "$registry/$($build.imageName)"
    $tagged = "${repository}:$Version"
    $parts = $build.tag -split '@'
    if ($parts.Count -gt 2 -or ($parts[0] -cne $tagged -and !($parts.Count -eq 2 -and $parts[0] -ceq $repository))) {
        throw "Unexpected build reference for $($build.imageName)."
    }
    $digest = aws ecr describe-images --region $region --registry-id $account --repository-name $build.imageName --image-ids "imageTag=$Version" --query 'imageDetails[0].imageDigest' --output text --no-cli-pager
    if ($LASTEXITCODE -ne 0 -or $digest -cnotmatch '^sha256:[0-9a-f]{64}$') {
        throw "Could not resolve the immutable $Version tag for $($build.imageName)."
    }
    if ($parts.Count -eq 2 -and $parts[1] -cne $digest) {
        throw "ECR digest differs from the build output for $($build.imageName)."
    }
    @{ imageName = $build.imageName; tag = "$repository@$digest" }
}
$json = @{ builds = @($resolved) } | ConvertTo-Json -Depth 4
[IO.File]::WriteAllText($OutputFile, $json)
