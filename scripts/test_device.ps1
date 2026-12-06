param(
  [string]$DeviceIp = '192.168.1.201',
  [int]$Port = 4370
)
$ErrorActionPreference = 'Stop'
Write-Host "Checking ZKTeco TCP reachability at ${DeviceIp}:$Port ..."
$result = Test-NetConnection -ComputerName $DeviceIp -Port $Port -WarningAction SilentlyContinue
if (-not $result.TcpTestSucceeded) {
  Write-Error "TCP port $Port is not reachable. Verify the terminal IP, LAN/VLAN, firewall, and device TCP/IP setting."
  exit 1
}
Write-Host 'TCP port is reachable.'
Write-Host 'In the HR app, configure a ZKTeco TCP/IP device with this IP and port, then choose Test connection and Sync now.'
