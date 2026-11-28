import { state } from "./state.js";
import { koreanError } from "./ui.js";
import { insightLink } from "./insights.js?v=27";
import { fillStatusCharacters } from "./status-characters.js?v=1";
import { loadVocabularyCatalog } from "./vocabulary-data.js?v=3";
import { allHanjaKnown, filterTopikVocabulary, matchTopikVocabulary, migakuWordStatus, parseTopikVocabulary } from "./topik-vocabulary-data.js?v=1";

const $ = (id) => document.getElementById(id);
let rows = [];
let visibleLimit = 80;
let loading = false;

function element(tag, value, className = "") {
	const node = document.createElement(tag);
	node.textContent = value;
	node.className = className;
	return node;
}

export function initializeTopikVocabulary() {
	for (const id of ["topikVocabularyFilter", "topikVocabularyWordFilter", "topikVocabularyHanjaFilter"]) {
		$(id).addEventListener("input", () => { visibleLimit = 80; renderTopikVocabulary(); });
	}
	$("topikVocabularyMore").addEventListener("click", () => { visibleLimit += 80; renderTopikVocabulary(); });
	document.addEventListener("hanja-status-change", renderTopikVocabulary);
	document.addEventListener("hanja-known-words-change", renderTopikVocabulary);
	document.addEventListener("hanja-view-change", ({detail}) => {
		if (detail.view === "topikVocabulary" && !rows.length) void loadTopikVocabulary();
	});
}

async function loadTopikVocabulary() {
	if (loading) return;
	loading = true;
	try {
		const [response, catalog] = await Promise.all([fetch("/data/topik-all-1666.tsv"), loadVocabularyCatalog()]);
		if (!response.ok) throw new Error(`TOPIK 어휘를 불러올 수 없습니다 (${response.status})`);
		rows = matchTopikVocabulary(parseTopikVocabulary(await response.text()), catalog);
		renderTopikVocabulary();
	} catch (error) {
		$("topikVocabularySummary").textContent = koreanError(error, "TOPIK 어휘를 불러올 수 없습니다");
	} finally {
		loading = false;
	}
}

export function renderTopikVocabulary() {
	if (!rows.length) return;
	const knownWords = state.knownWordsSource ? state.knownWords : null;
	const markedWords = state.knownWordsSource ? state.markedWords : null;
	const filtered = filterTopikVocabulary(rows, $("topikVocabularyFilter").value, $("topikVocabularyWordFilter").value, $("topikVocabularyHanjaFilter").value, knownWords, markedWords, state.ankiStatus);
	const body = $("topikVocabularyBody");
	body.replaceChildren();
	for (const row of filtered.slice(0, visibleLimit)) body.appendChild(renderRow(row, knownWords, markedWords));
	const allKnown = filtered.filter((row) => row.candidates.some((candidate) => allHanjaKnown(candidate.hanja, state.ankiStatus))).length;
	const status = state.ankiStatus ? ` · 모든 한자를 배운 표기 있는 단어 ${allKnown}개` : " · 앙키 상태 미확인";
	$("topikVocabularySummary").textContent = `${Math.min(filtered.length, visibleLimit)}개 표시 · 검색 결과 ${filtered.length}개 / 전체 ${rows.length}개${status}`;
	$("topikVocabularyMore").classList.toggle("is-hidden", filtered.length <= visibleLimit);
}

function renderRow(row, knownWords, markedWords) {
	const tr = document.createElement("tr");
	const word = element("td", "");
	word.append(element("span", row.word, "korean-word"));
	const wordStatus = {
		known: ["아는 단어", "is-success"],
		marked: ["표시한 단어", "is-purple"],
		unknown: ["모르는 단어", "is-light"],
		unverified: ["Migaku 미확인", "is-light"],
	}[migakuWordStatus(row.word, knownWords, markedWords)];
	word.append(element("span", wordStatus[0], `tag ${wordStatus[1]} ml-2`));
	const candidates = document.createElement("td");
	if (!row.candidates.length) candidates.append(element("span", "일치하는 표기 없음", "has-text-grey"));
	for (const candidate of row.candidates) {
		const item = element("div", "", "topik-vocabulary-candidate mb-2");
		const link = insightLink(candidate.hanja);
		link.className = "vocab-hanja";
		link.replaceChildren(fillStatusCharacters(document.createDocumentFragment(), candidate.hanja, state.ankiStatus));
		item.append(link);
		if (candidate.suffix) item.append(element("span", candidate.suffix, "korean-word"));
		const known = allHanjaKnown(candidate.hanja, state.ankiStatus);
		item.append(element("span", known === null ? "한자 미확인" : known ? "모든 한자 학습" : "배우지 않은 한자 있음", `tag ${known ? "is-success" : "is-light"} ml-2`));
		item.append(element("div", `KRDict${candidate.suffix ? " 어근" : ""}: ${candidate.meanings.join(" · ") || "영어 뜻 없음"}`, "is-size-7"));
		candidates.append(item);
	}
	tr.append(word, element("td", row.meaning), element("td", row.sentence, "topik-vocabulary-sentence"), candidates);
	return tr;
}
