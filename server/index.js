// Starts DHIVE: the built site (npm run build) and its data. Settings come from .env, see .env.example.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { createApi } from "./api.js";
import { openDatabase } from "./database.js";
import { createSite } from "./site.js";

const { DB_HOST = "localhost", DB_PORT = "3306", DB_NAME, DB_USER, DB_PASSWORD, TEACHER_EMAILS = "", FIREBASE_PROJECT = "hacklab-70033", PORT = "3000" } = process.env;
if (!DB_NAME || !DB_USER) throw new Error("DB_NAME and DB_USER are missing. Copy .env.example to .env and fill it in.");

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
async function verifyToken(token) {
    const { payload } = await jwtVerify(token, keys, { algorithms: ["RS256"], audience: FIREBASE_PROJECT, issuer: `https://securetoken.google.com/${FIREBASE_PROJECT}` });
    if (!payload.sub) throw new Error("The token names nobody.");
    return { uid: payload.sub, email: String(payload.email || ""), isVerified: payload.email_verified === true };
}

const db = await openDatabase({ host: DB_HOST, port: Number(DB_PORT), database: DB_NAME, user: DB_USER, password: DB_PASSWORD });
const api = createApi({ db, verifyToken, teacherEmails: TEACHER_EMAILS.split(",") });
const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
createSite({ folder, api }).listen(Number(PORT), () => console.log(`DHIVE runs on port ${PORT}`));
