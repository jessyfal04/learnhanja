import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { allHanjaKnown, filterTopikVocabulary, matchTopikVocabulary, migakuWordStatus, parseTopikVocabulary } from "./topik-vocabulary-data.js";

test("reads every word, definition, and sentence in the supplied TOPIK list", () => {
	const rows = parseTopikVocabulary(readFileSync(new URL("../data/topik-all-1666.tsv", import.meta.url), "utf8"));
	assert.equal(rows.length, 1666);
	assert.deepEqual(rows[0], {word: "기업", meaning: "company", sentence: "그는 구멍가게를 세계적인 기업으로 키웠다."});
	assert.throws(() => parseTopikVocabulary("기업\tcompany"), /1행/);
});

test("keeps all exact homophones with their own KRDict English meanings and uses a simple verb base fallback", () => {
	const catalog = [
		{hanja: "司會", hangul: "사회", meanings: ["host"]},
		{hanja: "社會", hangul: "사회", meanings: ["society"]},
		{hanja: "說明", hangul: "설명", meanings: ["explanation"]},
	];
	const rows = matchTopikVocabulary([
		{word: "사회", meaning: "society", sentence: "한국 사회"},
		{word: "설명하다", meaning: "explain", sentence: "설명했다"},
		{word: "알다", meaning: "know", sentence: "알았다"},
	], catalog);
	assert.deepEqual(rows[0].candidates.map(({hanja, meanings}) => [hanja, meanings]), [["司會", ["host"]], ["社會", ["society"]]]);
	assert.deepEqual(rows[1].candidates, [{hanja: "說明", suffix: "하다", meanings: ["explanation"]}]);
	assert.deepEqual(rows[2].candidates, []);
});

test("counts only active learned Hanja and filters Migaku words separately", () => {
	const rows = matchTopikVocabulary([{word: "사회", meaning: "society", sentence: "우리 사회"}], [
		{hanja: "司會", hangul: "사회", meanings: ["host"]},
		{hanja: "社會", hangul: "사회", meanings: ["society"]},
	]);
	const status = {characters: {社: {status: "known"}, 會: {status: "known"}, 司: {status: "known", suspended: true}}};
	assert.equal(allHanjaKnown("社會", status), true);
	assert.equal(allHanjaKnown("司會", status), false);
	assert.equal(allHanjaKnown("社會", null), null);
	assert.equal(migakuWordStatus("사회", new Set(["사회"]), new Set(["사회"])), "known");
	assert.equal(migakuWordStatus("사회", new Set(), new Set(["사회"])), "marked");
	assert.equal(filterTopikVocabulary(rows, "society", "known", "known", new Set(["사회"]), new Set(), status).length, 1);
	assert.equal(filterTopikVocabulary(rows, "", "unknown", "all", new Set(["사회"]), new Set(), status).length, 0);
});
