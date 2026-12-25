// Finds gaalis and swear words in Hindi, Hinglish and English, also when they are disguised (f**k, chuuutiya, b.h.o.s.d.i, ch0d).
// shortcut: a word list knows no context and no new spellings, add a report button for teachers when members get around it

// These may stand anywhere at the start of a longer word.
const STARTS = `chutiy chutia chutya chuteya madarchod madarjat maderchod madrchod behenchod behanchod bhenchod bhanchod bahenchod bahanchod benchod betichod
    bhosd bhosad bosdik bhonsd gandu gandmar gandfat lavde lawde laude lauda lavda lawda chudai chudwa chudakad haramkhor haramzad haramjad jhatu
    fuck motherfuck bulshit ashole nigger faggot
    चूतिय चुतिय मादरचोद बहनचोद भेनचोद भैनचोद बेटीचोद भोसड भोसडी गांडू हरामखोर हरामजाद चुदाई लौड`.split(/\s+/);

// These only count alone. Otherwise "gand" would refuse Gandhi, "chut" would refuse chutti and "लंड" would refuse London.
const WHOLE = new Set(`chut gand lund randi chodu chud lodu jhat harami bsdk bhsdk bkl mkc tmkc kutiya kamina kamine
    fck fuk shit shity bitch bitches bastard dick pusy slut whore cunt niga porn wtf stfu
    चूत गांड लंड रंडी चोदू हरामी कमीना कमीने झांट झाट कुतिया`.split(/\s+/));

const LOOKALIKES = { "@": "a", 4: "a", 3: "e", 1: "i", "!": "i", 0: "o", 5: "s", $: "s" };

// "*" in a word stands for any one letter.
const fits = (word, start) => word.length >= start.length && [...start].every((letter, index) => word[index] === letter || word[index] === "*");

function isBad(word) {
    const forms = [word, word.replace(/(.)\1+/gu, "$1")];
    const isMasked = word.includes("*") && word.replaceAll("*", "").length >= 2;
    return forms.some((form) => WHOLE.has(form) || STARTS.some((start) => fits(form, start) && (isMasked || !form.includes("*"))))
        || (isMasked && [...WHOLE].some((whole) => whole.length === word.length && fits(word, whole)));
}

export function hasBadWords(text) {
    const plain = String(text).toLowerCase().normalize("NFKD")
        .replace(/[\p{Cf}\u0300-\u036f\u093c]/gu, "")
        .replaceAll("\u0901", "\u0902")
        // b h o s d i and b.h.o.s.d.i are one word
        .replace(/(?<![\p{L}\p{M}\p{N}])[\p{L}](?:[\s._-]+\p{L}(?![\p{L}\p{M}\p{N}])){2,}/gu, (letters) => letters.replace(/[\s._-]+/g, ""));
    return (plain.match(/[\p{L}\p{M}\p{N}@$*!]+/gu) || []).some((part) => {
        const word = part.replace(/^[*!@]+|[*!@$]+$/g, "");
        if (!/\p{L}/u.test(word)) return false;
        return isBad(word) || isBad(word.replace(/[@$!0-5]/g, (sign) => LOOKALIKES[sign] || sign));
    });
}
