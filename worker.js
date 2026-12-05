export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const token = env.ACCESS_TOKEN;

    if (!token) {
      return env.ASSETS.fetch(request);
    }

    const cookie = request.headers.get("Cookie") || "";
    const hasCookie = cookie.includes("carpad_auth=" + token);
    const cookieHeader =
      "carpad_auth=" + token + "; Path=/; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax";

    if (url.searchParams.get("key") === token) {
      url.searchParams.delete("key");
      return new Response(null, {
        status: 302,
        headers: {
          Location: url.toString(),
          "Set-Cookie": cookieHeader,
        },
      });
    }

    const isPublicPath =
      url.pathname.startsWith("/admin") ||
      url.pathname.startsWith("/thumbs/") ||
      url.pathname.startsWith("/assets/") ||
      url.pathname === "/manifest.webmanifest" ||
      url.pathname === "/sw.js" ||
      url.pathname === "/registerSW.js";

    if (!hasCookie && !isPublicPath) {
      return new Response(
        "Access restricted. Please open CarPad using your volunteer invite link.",
        {
          status: 403,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "X-Robots-Tag": "noindex, nofollow",
          },
        }
      );
    }

    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    headers.set("X-Robots-Tag", "noindex, nofollow");
    if (hasCookie) {
      headers.append("Set-Cookie", cookieHeader);
    }
    return new Response(res.body, { status: res.status, headers });
  },
};