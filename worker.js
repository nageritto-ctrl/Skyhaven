import { CLIENT_HTML } from "./client.js";
import { CLIENT_RENDER_JS } from "./client_render.js";
import { CLIENT_APP_JS } from "./client_app.js";
export { RoomDO } from "./room_do.js";

const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function jsResponse(code) {
  return new Response(code, {
    status: 200,
    headers: {
      "content-type": "application/javascript; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export function normalizeRoomCode(raw) {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toUpperCase();
  return ROOM_CODE_RE.test(normalized) ? normalized : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET") {
      if (url.pathname === "/") {
        return new Response(CLIENT_HTML, {
          status: 200,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
            "x-content-type-options": "nosniff",
          },
        });
      }
      if (url.pathname === "/client_render.js") return jsResponse(CLIENT_RENDER_JS);
      if (url.pathname === "/client_app.js") return jsResponse(CLIENT_APP_JS);
      if (url.pathname === "/health") {
        return jsonResponse({ ok: true, service: "skyhaven-tycoon", step: 4, schemaVersion: 4 });
      }
    }

    if (url.pathname === "/ws") {
      if (request.method !== "GET") return jsonResponse({ error: "Method not allowed" }, 405);
      const upgrade = request.headers.get("Upgrade");
      if (!upgrade || upgrade.toLowerCase() !== "websocket") {
        return new Response("Expected Upgrade: websocket", { status: 426, headers: { upgrade: "websocket" } });
      }
      const roomCode = normalizeRoomCode(url.searchParams.get("room"));
      if (!roomCode) {
        return jsonResponse({ error: "Invalid room code [A-Z0-9]{4,8}" }, 400);
      }
      const stub = env.ROOM_DO.get(env.ROOM_DO.idFromName(roomCode));
      const forwardUrl = new URL(request.url);
      forwardUrl.searchParams.set("room", roomCode);
      return stub.fetch(new Request(forwardUrl.toString(), request));
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
