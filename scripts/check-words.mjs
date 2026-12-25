// Checks the gaali filter: what it must stop, and the normal words that look alike and must pass.
// Run: node scripts/check-words.mjs
import assert from "node:assert/strict";
import { hasBadWords } from "../server/moderation.js";

const BAD = ["tu chutiya hai", "CHUUUTIYA", "ch*tiya", "chut!ya", "ch0du", "b h o s d i k e", "b.h.o.s.d.i", "madarchod!", "behenchod", "bhenchodd", "gaandu", "gaand", "harami", "BSDK", "randi",
    "f**k this", "fuuuck", "fucking", "f.u.c.k", "sh1t", "$hit", "bullshit", "a$$hole", "b\u200bitch", "**bitch**", "bítch", "pussy", "nigger",
    "तू चूतिया है", "मादरचोद", "गाँडू", "गांड", "हरामी", "लौड़े", "भोसड़ी के"];
const FINE = ["Mahatma Gandhi", "chutti kab hai", "chutney", "chodo yaar", "chhod do", "random.randint(1, 6)", "class assignment", "parachute", "Shital Sharma", "Sheetal", "Dickens", "cockpit", "Niger river",
    "hello", "push to GitHub", "a*b*c", "x ** y", "5 * 3 = 15", "f(x) = a * b", "**bold** text", "*args, **kwargs", "I am a boy", "A B C D", "if (a != b && !c)", "user@example.com", "const land = 3;", "shift the grid",
    "chot lag gayi", "Laundry", "bc I like it", "analysis", "Saturday 4:30", "s*i*t", "लंडन", "गांडीव", "छुट्टी", "नमस्ते दोस्तों", ""];
for (const text of BAD) assert.ok(hasBadWords(text), `should be stopped: ${text}`);
for (const text of FINE) assert.ok(!hasBadWords(text), `should pass: ${text}`);
console.log(`All good: ${BAD.length} stopped, ${FINE.length} passed`);
