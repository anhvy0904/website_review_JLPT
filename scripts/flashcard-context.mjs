// Rebuild the public, word-only lookup from the restored books and the open
// Tatoeba export. Never send a learner's words, choices or history to a service.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import bzip from 'seek-bzip';

// Use exactly the same candidate words as the Save flashcard button, including
// kanji resolved from kana options. Compile only the two local source modules.
fs.mkdirSync('.jlpt-data/context', {recursive:true});
for (const name of ['hanviet', 'kanji-dict']) {
  const {outputText} = ts.transpileModule(fs.readFileSync('lib/' + name + '.ts', 'utf8'), {
    compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020},
  });
  fs.writeFileSync('.jlpt-data/context/' + name + '.js', outputText);
}
const {getEnrichedQuestionVocabulary} = createRequire(import.meta.url)('../.jlpt-data/context/kanji-dict.js');

const root = 'public/data/';
const read = name => JSON.parse(fs.readFileSync(root + name + '.json', 'utf8'));
const clean = s => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/_/g, '').trim();
const variants = word => word.replace('［ぉ］','').replace(/[［］\[\]\s]/g, '').replace(/（[^）]*）/g, '').split(/[・／/]/).filter(Boolean);
const words = new Map();
const phrases = new Map();
const examContexts = new Map();
function register(word, example) {
  for (const key of variants(word)) {
    if (!words.has(key)) words.set(key, []);
    if (example?.ja && example?.vi && !words.get(key).some(e => e.ja === example.ja))
      words.get(key).push(example);
  }
}
for (const {units} of read('tango_n3')) for (const unit of units)
  for (const w of unit.words) register(w.kanji, { ja: w.example.japanese, vi: w.example.meaning });
for (const l of read('learning/mimikara-n3')) for (const w of l.words) register(w.word);
for (const w of read('learning/onomatopoeia/index').entries) {
  register(w.word);
  for (const c of w.conversations) for (const d of c.dialogues)
    if (variants(w.word).some(v => clean(d.ja).includes(v))) register(w.word, { ja: clean(d.ja), vi: d.vi });
}
for (const file of fs.readdirSync(root + 'exams')) {
  if (!file.endsWith('.json') || file === 'index.json') continue;
  const exam = read('exams/' + file.slice(0, -5));
  if (exam.status !== 'published') continue;
  for (const q of exam.questions) {
    const prompt = clean(q.questionText || '');
    const answer = q.options.find(option => option.id === q.correctOptionId)?.text;
    const gap = /（\s*）|\(\s*\)/;
    const ja = answer && gap.test(prompt) ? prompt.replace(gap, answer) : prompt;
    for (const v of getEnrichedQuestionVocabulary(q)) {
      // A distractor can be intentionally ungrammatical. Show a verified
      // pattern from the same question instead of inserting that option.
      const pattern = q.explanation.grammarPoints?.find(g => g.exampleJa && g.pattern);
      if (v.word && pattern && !examContexts.has(v.word))
        examContexts.set(v.word, { related: true,
          example: { ja: clean(pattern.exampleJa), vi: pattern.exampleVi },
          phrases: [{text: pattern.pattern}],
        });
      if (v.word) register(v.word, ja.includes(v.word) && !/[（）()＿]|[.]{2}/.test(ja) && ja.length < 70
        ? {ja, vi: q.explanation.translationVi} : undefined);
    }
  }
}
for (const w of read('vocabulary/n3-vocab-200')) register(w.word);
const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });
const hasHan = /\p{Script=Han}/u;
const particles = /^(が|を|に|と|は|の|も|で|へ|から|まで|より|や|だけ|って|な)$/;
const endings = /^(た|だ|です|ます|まし|する|し|いる|ない|なかっ|れる|られる|て|い|たい|う|そう|でし|く|った)$/;
function snippet(sentence, key) {
  const tokens = Array.from(segmenter.segment(sentence), s => s.segment);
  const pos = sentence.indexOf(key);
  const i = tokens.findIndex((_, n) => tokens.slice(0, n).join('').length === pos);
  if (i < 0) return;
  let j = i + 1;
  while (j < tokens.length && tokens.slice(i, j).join('').length < key.length) j++;
  if (tokens.slice(i, j).join('') !== key) return;
  const content = s => s && !particles.test(s) && !endings.test(s) && /^[ぁ-んァ-ヶ一-龯ー々]+$/.test(s);
  const left = tokens[i-2];
  const particle = tokens[i-1];
  const right = tokens[j+1];
  // Only take a noun chunk with a clear boundary, or the complete predicate.
  if (/^(の|な)$/.test(particle) && content(left)) return left + particle + key;
  if (/^(の|な)$/.test(tokens[j]) && content(right) &&
      (!content(tokens[j+2]) && !endings.test(tokens[j+2]))) return key + tokens[j] + right;
  if (content(left) && /^(に|が|を|で|へ|から|まで)$/.test(particle) && /[ぁ-ん]$/.test(key))
    return left + particle + key;
  const tail = sentence.slice(pos).split(/[、。？！]/)[0];
  if (tail.length <= 14 && tail.length > key.length && !/[てでをにのがはもやとしっ]$/.test(tail))
    return tail;
  if (content(left) && particles.test(particle) && !/^(は|も|や)$/.test(particle)) return left + particle + key;
  return '';
}

const candidates = new Map();
function consider(key, ja, example) {
  if ((phrases.get(key)?.length || 0) >= 2 && words.get(key).length) return;
  const phrase = snippet(ja, key);
  if (phrase === undefined && !hasHan.test(key)) return;
  if (phrase && !phrases.get(key)?.some(p => p.text === phrase)) {
    if (!phrases.has(key)) phrases.set(key, []);
    phrases.get(key).push({text:phrase, source:example?.source});
  }
  if (!words.get(key).length && example && (phrase !== undefined || (key.length > 1 && !/^[一-龯]+$/.test(key))))
    words.get(key).push(example);
}
for (const [key, list] of words) for (const e of list) if (e.ja.includes(key)) consider(key, e.ja);

try {
  const cache = '.jlpt-data/jpn.tsv.bz2';
  if (!fs.existsSync(cache)) {
    const response = await fetch('https://downloads.tatoeba.org/exports/per_language/jpn/jpn_sentences_detailed.tsv.bz2',
      {signal: AbortSignal.timeout(25000)});
    if (!response.ok) throw Error('Tatoeba ' + response.status);
    fs.mkdirSync('.jlpt-data', {recursive:true});
    fs.writeFileSync(cache, Buffer.from(await response.arrayBuffer()));
  }
  const lines = bzip.decode(fs.readFileSync(cache)).toString().split('\n');
  const keys = new Map();
  for (const key of words.keys()) {
    if (!keys.has(key[0])) keys.set(key[0], []);
    keys.get(key[0]).push(key);
  }
  for (const line of lines) {
    const [id, lang, ja, author] = line.split('\t');
    if (!/^\d+$/.test(id) || lang !== 'jpn' || !author || author === '\\N' || ja.length < 6 || ja.length > 32 ||
        !/^[ぁ-んァ-ヶ一-龯ー々、０-９0-9]+[。？！]$/.test(ja) ||
        /殺|死|暴|犯|銃|薬物|自殺|裸|性器|セックス|レイプ|麻薬|爆弾|乱用|馬鹿|バカ|ちんこ|おっぱい|エロ|戦争|殴|ナイフ|刃物|刺し|虐|痴漢|奴隷|差別/.test(ja)) continue;
    for (let i = 0; i < ja.length; i++) for (const key of keys.get(ja[i]) || []) {
      if (!ja.startsWith(key,i) || key.length >= ja.length-2) continue;
      if ((phrases.get(key)?.length || 0) >= 2 && words.get(key).length) continue;
      if (!candidates.has(key)) candidates.set(key, []);
      const list = candidates.get(key);
      if (list.length < 35) list.push({ja, source:{id,author}});
    }
  }
  for (const [key,list] of candidates) {
    const cost = e => Math.abs(e.ja.length - 15) + (e.ja.includes('トム') ? 4 : 0);
    list.sort((a,b) => cost(a)-cost(b));
    for (const e of list) consider(key, e.ja, e);
  }
} catch (err) {
  console.warn('Tatoeba unavailable, reusing credited extracts from the last deployment.', err.message);
  for (const origin of ['https://websitejlpt.vercel.app', 'https://websitereviewjlpt.vercel.app']) {
    try {
      const response = await fetch(origin + '/data/flashcard-context.json', {signal:AbortSignal.timeout(8000)});
      if (!response.ok) continue;
      const previous = await response.json();
      for (const [key, list] of words) {
        const cached = previous[key];
        if (!list.length && cached?.example?.source) list.push(cached.example);
        if (!phrases.has(key) && cached?.phrases?.length) phrases.set(key, cached.phrases);
      }
      break;
    } catch { /* Try the other production mirror. */ }
  }
}

const result = Object.create(null);
for (const [key,list] of words) {
  const parts = phrases.get(key) || [];
  result[key] = {example:list[0], phrases:parts.slice(0,2)};
}
const notes = fs.readFileSync('docs/flashcard-examples.md','utf8').split('## Âm thanh và sắc thái');
const annotated = block => block.split(/\r?\n/).filter(l => l.startsWith('- ')).map(line => {
  const [marked,vi] = line.slice(2).split(' — ');
  const key = marked.match(/\*([^*]+)\*/)?.[1];
  const text = marked.replaceAll('*','');
  const phrase = text.match(/【([^】]+)】/)?.[1];
  if (!key || !vi || !phrase) throw Error('Invalid example: '+line);
  return {key,example:{ja:text.replace(/[【】]/g,''),vi},phrase};
});
const custom = new Set();
for (const {key,example,phrase} of annotated(notes[0])) {
  if (!custom.has(key)) result[key] = {example,phrases:[]};
  result[key].phrases.push({text:phrase});
  custom.add(key);
}
// Homographs in the supplemental lessons have different meanings. Validate
// their order instead of silently reusing a sentence from a different sense.
const extras = read('learning/onomatopoeia/index').entries.filter(w=>!w.conversations.length);
const [soundNotes, phraseNotes] = notes[1].split('## Cụm từ bổ sung');
const sounds = annotated(soundNotes);
for (const line of phraseNotes.split(/\r?\n/).filter(l=>l.startsWith('- '))) {
  const key = line.match(/\*([^*]+)\*/)[1];
  const text = line.slice(2).replaceAll('*','');
  if (result[key]) result[key].phrases = [{text}];
}
if (extras.length !== sounds.length) throw Error('Missing sound examples');
extras.forEach((word,i) => {
  const {key,example,phrase} = sounds[i];
  if (!variants(word.word).includes(key)) throw Error('Check sound example ' + key);
  result['ono:'+word.id] = {example,phrases:[{text:phrase}]};
});
for (const word of read('learning/mimikara-n3').flatMap(l=>l.words)) {
  const match = variants(word.word).find(k => custom.has(k));
  if (match) result[word.word] = result[match];
}

for (const [word, context] of examContexts) {
  if (!result[word]?.example && !result[word]?.phrases?.length) result[word] = context;
}
for (const key of words.keys()) {
  if (/^\d[\d,]*円$/.test(key)) result[key] = {
    example: {ja: 'このバッグは税込で' + key + 'です。', vi: 'Chiếc túi này có giá ' +
      key.slice(0,-1).replaceAll(',', '.') + ' yên, đã bao gồm thuế.'},
    phrases: [{text: '税込で' + key}, {text:key + 'のバッグ'}],
  };
}
fs.writeFileSync(root+'flashcard-context.json', JSON.stringify(result));
console.log('Flashcard context:', words.size, 'lookup keys,', sounds.length, 'sense-specific examples.');
