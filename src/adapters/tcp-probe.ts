// UDP-only VPN protocols cannot be tested with a TCP connection to their port.
export function supportsTcpProbe(protocol: string) {
  return !['Hysteria', 'Hysteria 2', 'TUIC', 'WireGuard'].includes(protocol);
}
