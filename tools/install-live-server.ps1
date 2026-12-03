# 상시 테스트 서버와 테스트판 올리기를 작업 스케줄러에 등록한다 (한 번만 실행하면 됨, 다시 실행하면 설정을 덮어씀)
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\install-live-server.ps1
#
#   로컬용      http://localhost:5173 (게임 2567) : 이 컴퓨터의 작업 폴더 그대로 (커밋 안 한 내용도 바로 보임)
#   테스트판 올리기 : 서버는 켜지 않고, 원격 main이 바뀌면 https://test.class-village.duckdns.org 에 올림
#                     (다른 장소에서 접속용, tools/setup-test-server.sh 로 먼저 준비)
#
# 지우려면: Unregister-ScheduledTask -TaskName 'ClassVillage live test server' -Confirm:$false
#           Unregister-ScheduledTask -TaskName 'ClassVillage live main server' -Confirm:$false
$repo = Split-Path $PSScriptRoot -Parent
$node = (Get-Command node).Source
$logDir = Join-Path $env:LOCALAPPDATA 'ClassVillage'
$servers = @(
  @{ Name = 'ClassVillage live test server'; Args = ''; Log = 'live-server.log'; Desc = '우리 반 마을 로컬 테스트 서버(localhost:5173, 작업 폴더)를 늘 켜 둔다' },
  @{ Name = 'ClassVillage live main server'; Args = ' --main --deploy-test'; Log = 'live-main-server.log'; Desc = '원격 main이 바뀌면 우리 반 마을 테스트판(test.class-village.duckdns.org)에 올린다' }
)
foreach ($s in $servers) {
  $log = Join-Path $logDir $s.Log # 켤 때마다 새로 씀
  # 창 없이 켠다 (conhost --headless): 로그인할 때마다 검은 창이 뜨지 않게
  $action = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\conhost.exe" `
    -Argument "--headless `"$node`" tools\live-server.cjs$($s.Args) --log `"$log`"" -WorkingDirectory $repo
  # 로그인할 때 켜고, 2분마다 살아 있는지 본다 (이미 켜져 있으면 그냥 넘어감)
  $logon = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  $every = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 2)
  $settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero)
  Register-ScheduledTask -TaskName $s.Name -Action $action -Trigger $logon, $every -Settings $settings `
    -Description $s.Desc -Force | Out-Null
  Start-ScheduledTask -TaskName $s.Name
  Write-Output "등록함: $($s.Name)"
}
