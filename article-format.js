import { escapeHtml } from "./portal-data.js";

function restoreInlineTokens(text, tokens) {
    return tokens.reduce((result, token, index) => {
        return result.replaceAll(`__ARTICLE_TOKEN_${index}__`, token);
    }, text);
}

function getLineStart(value = "", index = 0) {
    const boundary = value.lastIndexOf("\n", Math.max(0, index - 1));
    return boundary === -1 ? 0 : boundary + 1;
}

function getLineEnd(value = "", index = 0) {
    const boundary = value.indexOf("\n", index);
    return boundary === -1 ? value.length : boundary;
}

function getLineSelection(value = "", selectionStart = 0, selectionEnd = 0) {
    return {
        start: getLineStart(value, selectionStart),
        end: getLineEnd(value, selectionEnd)
    };
}

function ensureBlockSpacing(value = "", start = 0, end = 0) {
    const before = value.slice(0, start);
    const after = value.slice(end);
    const prefix = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const suffix = after && !after.startsWith("\n\n") ? (after.startsWith("\n") ? "\n" : "\n\n") : "";

    return {
        prefix,
        suffix
    };
}

function formatInlineMarkdown(value = "") {
    let text = escapeHtml(value); // everything below works on safe text, so nothing is escaped twice
    const tokens = [];

    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (match, label, url) => {
        const token = `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
        const placeholder = `__ARTICLE_TOKEN_${tokens.length}__`;
        tokens.push(token);
        return placeholder;
    });

    text = text.replace(/`([^`]+)`/g, (match, code) => {
        const placeholder = `__ARTICLE_TOKEN_${tokens.length}__`;
        tokens.push(`<code>${code}</code>`);
        return placeholder;
    });

    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");

    return restoreInlineTokens(text, tokens);
}

export function getReadTime(body) {
    return `${Math.max(1, Math.ceil(body.split(/\s+/).length / 180))} min read`;
}

export function renderArticleBodyHtml(markdown = "") {
    const normalized = String(markdown || "").replace(/\r\n/g, "\n").trim();
    if (!normalized) {
        return "<p>No full article has been written yet.</p>";
    }

    const lines = normalized.split("\n");
    const blocks = [];

    for (let index = 0; index < lines.length;) {
        const rawLine = lines[index];
        const line = rawLine.trim();

        if (!line) {
            index += 1;
            continue;
        }

        if (line.startsWith("```")) {
            const codeLines = [];
            index += 1;

            while (index < lines.length && !lines[index].trim().startsWith("```")) {
                codeLines.push(lines[index]);
                index += 1;
            }

            if (index < lines.length) {
                index += 1;
            }

            blocks.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
            continue;
        }

        const headingMatch = rawLine.match(/^(#{1,3})\s+(.+)$/);
        if (headingMatch) {
            const level = headingMatch[1].length === 3 ? 3 : 2; // the page title is the only h1
            blocks.push(`<h${level}>${formatInlineMarkdown(headingMatch[2].trim())}</h${level}>`);
            index += 1;
            continue;
        }

        if (/^(-|\*)\s+/.test(line)) {
            const items = [];

            while (index < lines.length && /^(-|\*)\s+/.test(lines[index].trim())) {
                items.push(lines[index].trim().replace(/^(-|\*)\s+/, ""));
                index += 1;
            }

            blocks.push(`<ul>${items.map((item) => `<li>${formatInlineMarkdown(item)}</li>`).join("")}</ul>`);
            continue;
        }

        if (/^\d+\.\s+/.test(line)) {
            const items = [];

            while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
                items.push(lines[index].trim().replace(/^\d+\.\s+/, ""));
                index += 1;
            }

            blocks.push(`<ol>${items.map((item) => `<li>${formatInlineMarkdown(item)}</li>`).join("")}</ol>`);
            continue;
        }

        if (line.startsWith(">")) {
            const quoteLines = [];

            while (index < lines.length && lines[index].trim().startsWith(">")) {
                quoteLines.push(lines[index].trim().replace(/^>\s?/, ""));
                index += 1;
            }

            blocks.push(`<blockquote><p>${formatInlineMarkdown(quoteLines.join(" "))}</p></blockquote>`);
            continue;
        }

        const paragraphLines = [];

        while (index < lines.length) {
            const nextLine = lines[index];
            const nextTrimmed = nextLine.trim();

            if (!nextTrimmed || nextTrimmed.startsWith("```") || /^#{1,3}\s+/.test(nextLine) || /^(-|\*)\s+/.test(nextTrimmed) || /^\d+\.\s+/.test(nextTrimmed) || nextTrimmed.startsWith(">")) {
                break;
            }

            paragraphLines.push(nextTrimmed);
            index += 1;
        }

        blocks.push(`<p>${formatInlineMarkdown(paragraphLines.join(" "))}</p>`);
    }

    return blocks.join("");
}

export function applyMarkdownFormat(textarea, format = "bold") {
    if (!textarea) {
        return;
    }

    const value = textarea.value || "";
    const selectionStart = textarea.selectionStart ?? value.length;
    const selectionEnd = textarea.selectionEnd ?? value.length;
    const selectedText = value.slice(selectionStart, selectionEnd);

    const inlineMap = {
        bold: { before: "**", after: "**", placeholder: "bold text" },
        italic: { before: "*", after: "*", placeholder: "italic text" },
        code: { before: "`", after: "`", placeholder: "code" }
    };

    const blockMap = {
        heading: { prefix: "## ", placeholder: "Section heading" },
        quote: { prefix: "> ", placeholder: "Quoted insight" },
        bullet: { prefix: "- ", placeholder: "List item" },
        codeblock: { before: "```\n", after: "\n```", placeholder: "const result = doWork();" }
    };

    let nextValue = value;
    let nextSelectionStart = selectionStart;
    let nextSelectionEnd = selectionEnd;

    if (inlineMap[format]) {
        const config = inlineMap[format];
        const textToWrap = selectedText || config.placeholder;
        const needsLeadingSpace = !selectedText && selectionStart > 0 && /\S/.test(value.charAt(selectionStart - 1));
        const needsTrailingSpace = !selectedText && selectionEnd < value.length && /\S/.test(value.charAt(selectionEnd));
        const replacement = `${needsLeadingSpace ? " " : ""}${config.before}${textToWrap}${config.after}${needsTrailingSpace ? " " : ""}`;
        nextValue = `${value.slice(0, selectionStart)}${replacement}${value.slice(selectionEnd)}`;
        nextSelectionStart = selectionStart + (needsLeadingSpace ? 1 : 0) + config.before.length;
        nextSelectionEnd = nextSelectionStart + textToWrap.length;
    } else if (format === "codeblock") {
        const config = blockMap.codeblock;
        const range = { start: selectionStart, end: selectionEnd };
        const textToWrap = (selectedText || config.placeholder).replace(/^\n+|\n+$/g, "");
        const spacing = ensureBlockSpacing(value, range.start, range.end);
        const replacement = `${spacing.prefix}${config.before}${textToWrap}${config.after}${spacing.suffix}`;
        nextValue = `${value.slice(0, range.start)}${replacement}${value.slice(range.end)}`;
        nextSelectionStart = range.start + spacing.prefix.length + config.before.length;
        nextSelectionEnd = nextSelectionStart + textToWrap.length;
    } else if (blockMap[format]) {
        const config = blockMap[format];
        const range = selectedText ? { start: selectionStart, end: selectionEnd } : getLineSelection(value, selectionStart, selectionEnd);
        const rawBlock = selectedText || value.slice(range.start, range.end) || config.placeholder;
        const cleanedBlock = rawBlock.replace(/^\n+|\n+$/g, "") || config.placeholder;
        const replacement = cleanedBlock
            .split("\n")
            .map((line) => {
                const strippedLine = line.replace(/^(\s*)(#{1,3}\s+|>\s+|-+\s+|\*\s+|\d+\.\s+)/, "$1");
                return `${config.prefix}${strippedLine.trim() || config.placeholder}`;
            })
            .join("\n");
        nextValue = `${value.slice(0, range.start)}${replacement}${value.slice(range.end)}`;
        nextSelectionStart = range.start + config.prefix.length;
        nextSelectionEnd = range.start + replacement.length;
    }

    textarea.value = nextValue;
    textarea.focus();
    textarea.setSelectionRange(nextSelectionStart, nextSelectionEnd);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

export function normalizeArticles(items = [], roleFallback = "student") {
    return items.map((article) => ({
        id: article.id || "",
        role: article.role === "authority" ? "authority" : roleFallback,
        title: article.title || "Untitled article",
        summary: article.summary || "",
        supportNote: article.supportNote || "",
        body: article.body || article.summary || "No full article has been written yet.",
        author: article.author || "Student",
        authorId: article.authorId || "",
        meta: article.meta || (roleFallback === "authority" ? "DHIVE mentors" : "Student"),
        topic: article.topic || "Build Log",
        readTime: article.readTime || "",
        avatar: article.avatar || (roleFallback === "authority" ? "images/logo.png" : "images/avatar.png"),
        createdAt: article.createdAt || ""
    })).sort((left, right) => new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime());
}
