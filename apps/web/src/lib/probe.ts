/** Check the actual streamable endpoint with a newly issued token, without a browser session. */
export async function probe(token: string) {
  const version = '2025-11-25'
  const signal = AbortSignal.timeout(8000)
  const invoke = async (method: string, params: Record<string, unknown>, id?: number): Promise<unknown> => {
    const result = await fetch('/mcp', {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': version,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', method, id, params }),
    })
    if (!result.ok) throw new Error('MCP unavailable')
    if (!id) return
    const body: unknown = await result.json()
    if (!body || typeof body !== 'object' || !('id' in body) || body.id !== id || !('result' in body))
      throw new Error('Invalid reply')
    return body.result
  }
  await invoke(
    'initialize',
    { protocolVersion: version, capabilities: {}, clientInfo: { name: 'Creator Studio', version: '0.1.0' } },
    1,
  )
  await invoke('notifications/initialized', {})
  const discovery = await invoke('tools/list', {}, 2)
  if (
    !discovery ||
    typeof discovery !== 'object' ||
    !('tools' in discovery) ||
    !Array.isArray(discovery.tools)
  )
    throw new Error('No tools')
  return discovery.tools.length
}
