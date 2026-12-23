// The web server: /api is data, everything else is a file from the built site.
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".ico": "image/x-icon" };

export function createSite({ folder, api, changeFile = (content) => content }) {
    const root = path.resolve(folder);

    async function sendFile(request, response) {
        let name;
        try {
            name = decodeURIComponent(new URL(request.url, "http://x").pathname);
        } catch {
            name = ""; // a broken address: ends as "not found"
        }
        const file = path.join(root, name.endsWith("/") ? `${name}index.html` : name);
        const type = TYPES[path.extname(file).toLowerCase()];
        let found = file;
        let info = null;
        // Refuse anything that climbs out of the folder, hidden files, and types the site does not use.
        if (file.startsWith(root + path.sep) && type && !name.includes("/.") && !name.includes("\0")) info = await fs.stat(file).catch(() => null);
        const isFound = Boolean(info?.isFile());
        if (!isFound) {
            found = path.join(root, "404.html");
            info = await fs.stat(found);
        }
        const tag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
        const headers = { "Content-Type": isFound ? type : TYPES[".html"], "Cache-Control": "no-cache", ETag: tag };
        if (isFound && request.headers["if-none-match"] === tag) {
            response.writeHead(304, headers).end();
            return;
        }
        const content = changeFile(await fs.readFile(found), found);
        response.writeHead(isFound ? 200 : 404, headers).end(request.method === "HEAD" ? undefined : content);
    }

    return http.createServer(async (request, response) => {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("X-Frame-Options", "SAMEORIGIN");
        response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        try {
            if (/^\/api(\/|$|\?)/.test(request.url)) await api(request, response);
            else if (["GET", "HEAD"].includes(request.method)) await sendFile(request, response);
            else response.writeHead(405).end();
        } catch (error) {
            console.error(request.method, request.url.split("?")[0], error);
            if (!response.headersSent) response.writeHead(500);
            response.end();
        }
    });
}
