export function subscribeSupabaseChanges(
  supabaseUrl: string,
  apiKey: string,
  tables: string[],
  onChange: () => void,
  accessToken: string = apiKey,
): () => void {
  let socket: WebSocket | null = null;
  let heartbeat: number | undefined;
  let retry: number | undefined;
  let stopped = false;
  let sequence = 0;

  const nextRef = () => String(++sequence);
  const clearHeartbeat = () => {
    if (heartbeat !== undefined) window.clearInterval(heartbeat);
    heartbeat = undefined;
  };

  const connect = () => {
    if (stopped) return;
    const endpoint = supabaseUrl.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
    socket = new WebSocket(
      `${endpoint}/realtime/v1/websocket?apikey=${encodeURIComponent(apiKey)}&vsn=1.0.0`,
    );

    socket.addEventListener('open', () => {
      tables.forEach((table) => {
        const ref = nextRef();
        socket?.send(JSON.stringify({
          topic: `realtime:public:${table}`,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { ack: false, self: false },
              presence: { key: '' },
              postgres_changes: [{ event: '*', schema: 'public', table }],
            },
            access_token: accessToken,
          },
          ref,
          join_ref: ref,
        }));
      });
      clearHeartbeat();
      heartbeat = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({
            topic: 'phoenix',
            event: 'heartbeat',
            payload: {},
            ref: nextRef(),
            join_ref: null,
          }));
        }
      }, 25000);
    });

    socket.addEventListener('message', (event) => {
      try {
        const message = JSON.parse(String(event.data));
        if (message.event === 'postgres_changes') onChange();
      } catch {
        // Ignore malformed or non-JSON channel messages.
      }
    });

    socket.addEventListener('close', () => {
      clearHeartbeat();
      if (!stopped) retry = window.setTimeout(connect, 3000);
    });
    socket.addEventListener('error', () => socket?.close());
  };

  connect();
  return () => {
    stopped = true;
    clearHeartbeat();
    if (retry !== undefined) window.clearTimeout(retry);
    socket?.close();
  };
}
