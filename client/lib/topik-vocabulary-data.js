import { isActiveStudyStatus } from "./study-status.js";

export function parseTopikVocabulary(text) {
	return String(text).replace(/^\uFEFF/u, "").split(/\r?\n/u).filter(Boolean).map((line, index) => {
		const fields = line.split("\t");
		if (fields.length !== 3 || fields.some((field) => !field.trim())) throw new Error(`TOPIK 어휘 ${index + 1}행의 형식이 올바르지 않습니다`);
		return {word: fields[0].trim().normalize("NFC"), meaning: fields[1].trim(), sentence: fields[2].trim()};
	});
}

export function matchTopikVocabulary(rows, catalog) {
	const byHangul = new Map();
	for (const entry of catalog) {
		const key = entry.hangul.normalize("NFC");
		if (!byHangul.has(key)) byHangul.set(key, []);
		byHangul.get(key).push(entry);
	}
	return rows.map((row) => {
		let entries = byHangul.get(row.word) || [];
		let suffix = "";
		if (!entries.length) {
			for (const ending of ["하다", "되다"]) {
				if (!row.word.endsWith(ending)) continue;
				entries = byHangul.get(row.word.slice(0, -ending.length)) || [];
				if (entries.length) suffix = ending;
				break;
			}
		}
		const seen = new Set();
		const candidates = entries.filter((entry) => {
			const spelling = entry.hanja.normalize("NFKC");
			if (seen.has(spelling)) return false;
			seen.add(spelling);
			return true;
		}).map((entry) => ({hanja: entry.hanja, suffix, meanings: entry.meanings || []}));
		return {...row, candidates};
	});
}

export function allHanjaKnown(hanja, ankiStatus) {
	if (!ankiStatus) return null;
	const characters = [...String(hanja).normalize("NFKC")].filter((character) => /^\p{Script=Han}$/u.test(character));
	return characters.length > 0 && characters.every((character) => isActiveStudyStatus(ankiStatus.characters?.[character], "known"));
}

export function migakuWordStatus(word, knownWords, markedWords) {
	if (!(knownWords instanceof Set)) return "unverified";
	if (knownWords.has(word)) return "known";
	if (markedWords instanceof Set && markedWords.has(word)) return "marked";
	return "unknown";
}

export function filterTopikVocabulary(rows, query, wordFilter, hanjaFilter, knownWords, markedWords, ankiStatus) {
	const needle = String(query || "").trim().toLocaleLowerCase();
	return rows.filter((row) => {
		const wordStatus = migakuWordStatus(row.word, knownWords, markedWords);
		const hanjaKnown = row.candidates.some((candidate) => allHanjaKnown(candidate.hanja, ankiStatus));
		const text = [row.word, row.meaning, row.sentence, ...row.candidates.flatMap((candidate) => [candidate.hanja, ...candidate.meanings])].join(" ").toLocaleLowerCase();
		return (!needle || text.includes(needle))
			&& (wordFilter === "all" || wordFilter === wordStatus)
			&& (hanjaFilter === "all" || hanjaFilter === "known" && hanjaKnown || hanjaFilter === "unknown" && !hanjaKnown);
	});
}
