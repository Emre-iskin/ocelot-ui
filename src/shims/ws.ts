// ws shim for browser - Supabase realtime-js uses this in Node.js branch
// In browser, native WebSocket is used instead
export default typeof WebSocket !== "undefined" ? WebSocket : undefined;
