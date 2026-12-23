import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const ROOT_DIR = path.resolve(path.dirname(__filename));
const DIST_DIR = path.join(ROOT_DIR, "dist");
const ROOT_FILE_EXTENSIONS = new Set([".html", ".css", ".js"]);
const SAFE_DIRECTORIES = ["images"];
const SAFE_IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico"]);

async function resetDist() {
    await fs.rm(DIST_DIR, { recursive: true, force: true });
    await fs.mkdir(DIST_DIR, { recursive: true });
}

async function copyRootFiles() {
    const entries = await fs.readdir(ROOT_DIR, { withFileTypes: true });

    await Promise.all(entries.map(async (entry) => {
        if (!entry.isFile()) {
            return;
        }

        const extension = path.extname(entry.name).toLowerCase();
        if (!ROOT_FILE_EXTENSIONS.has(extension)) {
            return;
        }

        await fs.copyFile(
            path.join(ROOT_DIR, entry.name),
            path.join(DIST_DIR, entry.name)
        );
    }));
}

// Copies images from a folder and every folder inside it
async function copyImages(sourcePath, targetPath) {
    await fs.mkdir(targetPath, { recursive: true });
    const entries = await fs.readdir(sourcePath, { withFileTypes: true });

    await Promise.all(entries.map(async (entry) => {
        const from = path.join(sourcePath, entry.name);
        const to = path.join(targetPath, entry.name);

        if (entry.isDirectory()) {
            await copyImages(from, to);
            return;
        }

        if (entry.isFile() && SAFE_IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
            await fs.copyFile(from, to);
        }
    }));
}

async function copySafeDirectories() {
    await Promise.all(SAFE_DIRECTORIES.map(async (directoryName) => {
        const sourcePath = path.join(ROOT_DIR, directoryName);

        try {
            await fs.access(sourcePath);
        } catch {
            return; // Skip directories that are not present in the repo.
        }

        await copyImages(sourcePath, path.join(DIST_DIR, directoryName));
    }));
}

await resetDist();
await copyRootFiles();
await copySafeDirectories();

console.log(`GitHub Pages bundle prepared at ${DIST_DIR}`);
