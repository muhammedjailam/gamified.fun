/* =============================================================================
 *  ArabicKit — transliteration, letter-by-letter spelling (hijje) and automatic
 *  Tajweed coaching hints for the teacher.  Zero dependencies.
 * ============================================================================= */
const ArabicKit = (() => {
  const FATHA = 'َ', KASRA = 'ِ', DAMMA = 'ُ', SUKUN = 'ْ', SHADDA = 'ّ';
  const FATHATAN = 'ً', KASRATAN = 'ٍ', DAMMATAN = 'ٌ';
  const DAGGER = 'ٰ', MADDA = 'ٓ', HAMZA_ABOVE = 'ٔ', SUB_ALEF = 'ٖ', INV_DAMMA = 'ٗ';
  const SMALL_MEEM = 'ۢ', TATWEEL = 'ـ';

  const isMark = (c) => {
    const n = c.charCodeAt(0);
    return (n >= 0x064B && n <= 0x065F) || n === 0x0670 || (n >= 0x06D6 && n <= 0x06ED);
  };

  const CONS = {
    'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'ḥ', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z',
    'س': 's', 'ش': 'sh', 'ص': 'ṣ', 'ض': 'ḍ', 'ط': 'ṭ', 'ظ': 'ẓ', 'ع': 'ʿ', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
    'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ء': 'ʾ', 'أ': 'ʾ', 'إ': 'ʾ',
    'ؤ': 'ʾ', 'ئ': 'ʾ', 'ة': 't', 'ک': 'k', 'ی': 'y',
  };
  const SUN = new Set(['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن']);
  const HEAVY = new Set(['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ']);
  const THROAT = new Set(['ء', 'ه', 'ع', 'ح', 'غ', 'خ']);
  const QALQALAH = new Set(['ق', 'ط', 'ب', 'ج', 'د']);

  const LETTERS = {
    'ا': { name: 'Alif', sound: 'a / ā', makhraj: 'The open space of the mouth and throat — a pure, open sound.' },
    'ب': { name: 'Baa', sound: 'b', makhraj: 'Press both lips together, then release: “b”.' },
    'ت': { name: 'Taa', sound: 't', makhraj: 'Tongue tip taps the roots of the upper front teeth: a light “t”.' },
    'ث': { name: 'Thaa', sound: 'th (think)', makhraj: 'Tongue tip peeks between the teeth, blow softly: “th” as in think.' },
    'ج': { name: 'Jeem', sound: 'j', makhraj: 'Middle of the tongue presses the roof of the mouth: “j”.' },
    'ح': { name: 'Ḥaa', sound: 'ḥ', makhraj: 'Middle of the throat — a breathy “h”, like fogging a mirror.' },
    'خ': { name: 'Khaa', sound: 'kh', makhraj: 'Top of the throat — a raspy, heavy “kh” (full mouth).' },
    'د': { name: 'Daal', sound: 'd', makhraj: 'Tongue tip on the gum behind the upper teeth: “d”.' },
    'ذ': { name: 'Dhaal', sound: 'dh (this)', makhraj: 'Tongue tip between the teeth, with voice: “th” as in this.' },
    'ر': { name: 'Raa', sound: 'r', makhraj: 'Tongue tip just behind the upper gum — one light tap, no long roll.' },
    'ز': { name: 'Zaay', sound: 'z', makhraj: 'Like Seen but with voice — a buzzing “z”.' },
    'س': { name: 'Seen', sound: 's', makhraj: 'A whistling “s”, tongue tip near the lower front teeth.' },
    'ش': { name: 'Sheen', sound: 'sh', makhraj: 'Middle of the tongue, air spreads out: “sh”.' },
    'ص': { name: 'Ṣaad', sound: 'ṣ (heavy s)', makhraj: 'A heavy, whistling “s” — round and fill the mouth.' },
    'ض': { name: 'Ḍaad', sound: 'ḍ (heavy d)', makhraj: 'Side of the tongue against the upper molars — deep and heavy.' },
    'ط': { name: 'Ṭaa', sound: 'ṭ (heavy t)', makhraj: 'Tongue presses firmly on the upper gum — a heavy, full-mouth “t”.' },
    'ظ': { name: 'Ẓaa', sound: 'ẓ (heavy dh)', makhraj: 'Tongue between the teeth like Dhaal, but heavy with a full mouth.' },
    'ع': { name: 'ʿAyn', sound: 'ʿ', makhraj: 'Middle of the throat, gently squeezed — there is no English twin.' },
    'غ': { name: 'Ghayn', sound: 'gh', makhraj: 'Top of the throat, like a soft gargle — heavy.' },
    'ف': { name: 'Faa', sound: 'f', makhraj: 'Upper teeth touch the inside of the lower lip: “f”.' },
    'ق': { name: 'Qaaf', sound: 'q', makhraj: 'Very back of the tongue on the soft palate — deep, heavy “q”.' },
    'ك': { name: 'Kaaf', sound: 'k', makhraj: 'Back of the tongue, a little further forward than Qaaf: light “k”.' },
    'ل': { name: 'Laam', sound: 'l', makhraj: 'Tongue tip and edges touch the upper gum: “l”.' },
    'م': { name: 'Meem', sound: 'm', makhraj: 'Close the lips with a hum: “m”.' },
    'ن': { name: 'Noon', sound: 'n', makhraj: 'Tongue tip on the gum, with a nasal hum: “n”.' },
    'ه': { name: 'Haa', sound: 'h', makhraj: 'Deepest part of the throat — a soft breath: “h”.' },
    'و': { name: 'Waaw', sound: 'w / ū', makhraj: 'Round the lips: “w”.' },
    'لا': { name: 'Laam-Alif', sound: 'lā', makhraj: 'Laam and Alif written together as one shape: “lā”.' },
    'ء': { name: 'Hamzah', sound: 'ʾ', makhraj: 'Bottom of the throat — a clean catch, like the break in “uh-oh”.' },
    'ي': { name: 'Yaa', sound: 'y / ī', makhraj: 'Middle of the tongue rises toward the palate: “y”.' },
  };
  const LOOKALIKES = [['ب', 'ت', 'ث'], ['ج', 'ح', 'خ'], ['د', 'ذ'], ['ر', 'ز'], ['س', 'ش'], ['ص', 'ض'], ['ط', 'ظ'], ['ع', 'غ'], ['ف', 'ق']];

  /** Split one word into clusters: a base letter and the marks that sit on it. */
  function clusters(word) {
    const out = [];
    for (const ch of word) {
      if (ch === TATWEEL) continue;
      if (isMark(ch) && out.length) out[out.length - 1].m += ch;
      else if (!isMark(ch)) out.push({ b: ch, m: '' });
    }
    return out;
  }
  const has = (c, mark) => c && c.m.includes(mark);
  const vowelOf = (c) => {
    if (!c) return '';
    if (has(c, FATHATAN)) return 'an';
    if (has(c, KASRATAN)) return 'in';
    if (has(c, DAMMATAN)) return 'un';
    if (has(c, FATHA)) return has(c, DAGGER) ? 'ā' : 'a';
    if (has(c, KASRA)) return 'i';
    if (has(c, DAMMA)) return 'u';
    if (has(c, DAGGER)) return 'ā';
    if (has(c, SUB_ALEF)) return 'ī';
    if (has(c, INV_DAMMA)) return 'ū';
    return '';
  };

  const isAlif = (c) => c && (c.b === 'ا' || c.b === 'ٱ');
  const shortV = (c) => { const v = vowelOf(c); return v === 'a' || v === 'i' || v === 'u'; };

  /**
   * Transliterate a single word; `ctx.first` = first word of the phrase.
   * Returns { text, joinPrev } — joinPrev is true when the word opens with Hamzat
   * al-Waṣl and must be read joined to the word before it.
   */
  function translitWord(word, ctx) {
    const cs = clusters(word);
    let out = '';
    let joinPrev = false, article = false;
    let sunNext = false;   // the Laam of “al-” was silent: next doubled letter gets the hyphen
    const lengthen = (short, long) => {
      if (out.endsWith(short)) { out = out.slice(0, -short.length) + long; return true; }
      return false;
    };
    // An Alif at index i is the Alif of the article / Hamzat al-Waṣl?
    const isWaslAlif = (i) => {
      const c = cs[i], next = cs[i + 1];
      if (!isAlif(c) || !next) return false;
      const v = vowelOf(c);
      if (i === 0) return !v || (v === 'a' && next.b === 'ل');              // ا / اَلْ (Indo-Pak writes a Fatha on the article)
      if (v) return false;
      if (i === 1 && /[وفب]/.test(cs[0].b) && has(next, SUKUN)) return true;   // وَاسْمَعُوْا · وَاتْرُكُوْا
      return next.b === 'ل' && (has(next, SUKUN) || has(next, SHADDA) || !vowelOf(next) || has(cs[i + 2], SHADDA));
    };
    if (cs.length === 1) {                                                   // a lone letter in a spelled row
      const c = cs[0];
      if (isAlif(c) && !vowelOf(c)) return { text: 'ā', joinPrev: false };
      if (c.b === 'و' && !vowelOf(c)) return { text: 'ū', joinPrev: false };
      if (c.b === 'ي' && !vowelOf(c)) return { text: 'ī', joinPrev: false };
    }
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i], b = c.b, prev = cs[i - 1], next = cs[i + 1];
      const v = vowelOf(c);
      const sh = has(c, SHADDA);
      const sk = has(c, SUKUN);

      // ---- Alif family ----
      if (b === 'آ') {
        if (i === 0) out += 'ā';
        else if (!lengthen('a', 'ā')) out += 'ʾā';
        continue;
      }
      if (isAlif(c)) {
        if (has(c, FATHATAN)) { out += 'an'; continue; }                      // isolated اً
        if (has(c, KASRATAN)) { out += 'in'; continue; }
        if (has(c, DAMMATAN)) { out += 'un'; continue; }
        if (isWaslAlif(i)) {
          c.wasl = true;
          if (i === 0) {
            if (ctx.first) out += v || (next && next.b === 'ل' ? 'a' : (nextVowelIsU(cs) ? 'u' : 'i'));
            else { joinPrev = true; article = !!(next && next.b === 'ل'); }
          }
          continue;
        }
        if (i === 0) { out += v; continue; }                                  // اَ اِ اُ = Hamzah with a vowel
        if (prev && has(prev, FATHATAN)) continue;                            // زَبُوْرًا
        if (prev && prev.b === 'و' && !v && /(ū|w)$/.test(out)) continue;      // silent Alif: قَالُوْا
        if (!v) { if (!lengthen('a', 'ā') && !out.endsWith('ā')) out += 'ā'; continue; }
        if (v === 'ā' && i === 1 && /[وفب]/.test(prev.b)) { out += 'ʾā'; continue; }   // وَاٰتَيْنَا
        if (v === 'ā') { if (!lengthen('a', 'ā')) out += (shortV(prev) ? 'ʾ' : '') + 'ā'; continue; }
        out += 'ʾ' + v; continue;                                             // mid-word Hamzah: بِاِذْنِهٖ
      }
      if (b === 'ى') { if (!lengthen('a', 'ā') && !out.endsWith('ā')) out += 'ā'; continue; }

      // ---- Laam of the article ----
      if (b === 'ل' && prev && prev.wasl && !v && !sh) {
        if (next && has(next, SHADDA) && SUN.has(next.b)) { sunNext = true; continue; }  // silent sun Laam
        out += 'l-'; continue;
      }

      // ---- Waaw / Yaa as long vowels or leen ----
      if (b === 'و' && !v && !sh) {
        if (/u$/.test(out)) { lengthen('u', 'ū'); continue; }
        out += 'w'; continue;
      }
      if (b === 'ي' && !v && !sh) {
        if (/i$/.test(out)) { lengthen('i', 'ī'); continue; }
        out += 'y'; continue;
      }

      // ---- Taa marbūṭah ----
      if (b === 'ة') { out += v ? 't' + v : 'h'; continue; }

      let cons = CONS[b];
      if (cons === undefined) { out += b; continue; }
      if (cons === 'ʾ' && i === 0) cons = '';
      if (b === 'ن' && c.m.includes(SMALL_MEEM)) cons = 'm';                  // Iqlāb
      if (sh && cons) {
        if (sunNext) out += cons === 'l' ? 'll' : cons + '-' + cons;          // an-nās · but Allāh
        else if (i === 0) out += cons;                                        // assimilated: مِّنْ رَّسُوْلُ وَّ
        else out += cons + cons;
      } else out += cons;
      sunNext = false;
      out += v;
    }
    out = out.replace(/^ūlāʾ/, 'ulāʾ');                                       // اُولٰٓئِكَ — the Waaw is silent
    return { text: out, joinPrev, article };
  }
  function nextVowelIsU(cs) {
    for (let i = 1; i < cs.length; i++) { const v = vowelOf(cs[i]); if (v) return v === 'u' || v === 'ū'; }
    return false;
  }

  /** Transliterate a whole item. */
  function translit(text, opts = {}) {
    const words = text.trim().split(/\s+/);
    if (opts.letters) {
      return words.map((w) => (LETTERS[w] ? LETTERS[w].name : translitWord(w, { first: true }).text)).join(' · ');
    }
    const drill = words.length > 1 && words.every((w) => clusters(w).length <= 2);
    let out = '';
    words.forEach((w, i) => {
      const t = translitWord(w, { first: i === 0 || drill });
      const text = t.text.replace(/-$/, '');
      if (i === 0) out = text;
      else if (t.joinPrev) out = out.replace(/ā$/, 'a').replace(/ī$/, 'i').replace(/ū$/, 'u') + (t.article ? '' : '-') + text;
      else out += (drill ? ' · ' : ' ') + text;
    });
    return out.replace(/\s+/g, ' ').trim();
  }

  /** Letter-by-letter spelling tiles for each word (hijje). */
  function spell(text) {
    return text.trim().split(/\s+/).map((w) => clusters(w).map((c) => c.b + c.m));
  }

  // ---- Tajweed & reading coaching hints ---------------------------------------------
  function tips(text, mode) {
    const out = [];
    const add = (key, icon, title, body) => { if (!out.find((t) => t.key === key)) out.push({ key, icon, title, body }); };
    const words = text.trim().split(/\s+/);
    const all = words.map(clusters);
    const flat = all.flat();

    if (mode === 'letters') {
      const L = LETTERS[text.trim()];
      if (L) {
        add('makhraj', '👄', `${L.name} — “${L.sound}”`, L.makhraj);
        const group = LOOKALIKES.find((g) => g.includes(text.trim()));
        if (group) add('look', '👀', 'Look-alike letters', `Same body, different dots: ${group.join('  ')} — count the dots before naming it.`);
        if (HEAVY.has(text.trim())) add('heavy', '🏋️', 'Heavy letter', 'One of the 7 heavy letters (خ ص ض غ ط ق ظ): read with a full, rounded mouth.');
        if (THROAT.has(text.trim())) add('throat', '🗣️', 'Throat letter', 'This letter comes from the throat — feel it vibrate deep inside.');
      }
      return out;
    }

    if (text.includes('اللّٰه') || text.includes('لِلّٰه')) {
      add('allah', '✨', 'The Name of Allah', 'After Fatha or Damma the Laam of Allah is HEAVY (Allāh). After Kasra it is LIGHT (billāhi, lillāhi).');
    }
    if (text.includes(SMALL_MEEM)) add('iqlab', '🔁', 'Iqlāb (little Meem)', 'The small Meem on the Noon means: turn the Noon into a humming Meem before Baa, with Ghunnah (2 counts).');

    flat.forEach((c, i) => {
      const nxt = flat[i + 1];
      if (has(c, SHADDA) && (c.b === 'ن' || c.b === 'م')) add('ghunnah', '🎵', 'Ghunnah — nose hum', `${c.b} with Shaddah: hold a gentle hum through the nose for 2 counts.`);
      else if (has(c, SHADDA)) add('shaddah', '✌️', 'Shaddah — say it twice', `Press on ${c.b} twice: once stopped, once with its vowel.`);
      if (has(c, FATHATAN) || has(c, KASRATAN) || has(c, DAMMATAN)) add('tanween', '🔔', 'Tanween', 'Double vowel = vowel + a soft Noon: “an”, “in”, “un”.');
      if (has(c, SUKUN) && QALQALAH.has(c.b)) add('qalqalah', '🏀', 'Qalqalah — bounce', `${c.b} with Sukoon gets a small echo bounce (ق ط ب ج د).`);
      if (has(c, SUKUN) && (c.b === 'و' || c.b === 'ي')) {
        const p = flat[i - 1];
        if (p && has(p, FATHA)) add('leen', '🌊', 'Leen — soft glide', `Fatha + ${c.b}ْ makes a smooth “${c.b === 'و' ? 'aw' : 'ay'}” — short and gentle, not stretched.`);
      }
      if (c.b === 'آ' || has(c, DAGGER) || has(c, SUB_ALEF) || has(c, INV_DAMMA)) add('madd', '📏', 'Madd — stretch', 'Long vowel: stretch it for 2 counts (one-two).');
      if (nxt && !vowelOf(nxt) && !has(nxt, SHADDA)) {
        if ((nxt.b === 'ا' && has(c, FATHA)) || (nxt.b === 'و' && has(c, DAMMA)) || (nxt.b === 'ي' && has(c, KASRA))) {
          add('madd', '📏', 'Madd — stretch', `${nxt.b} after its matching vowel is a Madd letter: stretch 2 counts.`);
        }
      }
      if (has(c, MADDA)) add('maddLong', '📐', 'Long Madd sign', 'The wavy Madd sign ( ٓ ) means stretch longer — 4 to 5 counts.');
    });
    words.forEach((w, wi) => {
      const cs = all[wi];
      if (cs.length > 2 && (cs[0].b === 'ا' || cs[0].b === 'ٱ') && cs[1].b === 'ل' && !vowelOf(cs[0])) {
        const n = cs[2];
        if (n && has(n, SHADDA) && SUN.has(n.b)) add('sun', '☀️', 'Sun letter — silent Laam', `In “${w}” the Laam is silent; jump straight to the doubled ${n.b}.`);
        else add('moon', '🌙', 'Moon letter — clear Laam', `In “${w}” say the Laam clearly with Sukoon: “al-”.`);
        if (wi > 0) add('wasl', '🔗', 'Joining (Waṣl)', 'The Alif at the start of “al-” is skipped when you join it to the word before.');
      }
    });
    if (flat.some((c) => HEAVY.has(c.b))) add('heavy', '🏋️', 'Heavy letters', `Fill the mouth for ${[...new Set(flat.filter((c) => HEAVY.has(c.b)).map((c) => c.b))].join(' ')}.`);
    if (flat.some((c) => c.b === 'ع' || c.b === 'ح')) add('throat', '🗣️', 'Throat letters', 'ع and ح come from the middle of the throat — don’t swap them for “a” or “h”.');
    if (mode === 'reading' && words.length >= 3) add('pace', '🐢', 'Phrase reading', 'Point under each word; read slowly, then read the whole phrase smoothly once more.');
    return out.slice(0, 4);
  }

  /** Base letters used in an item (for letter-focused feedback). */
  function baseLetters(text) {
    return [...new Set(text.replace(/\s+/g, '').split('').filter((c) => !isMark(c) && c !== TATWEEL))];
  }

  return { translit, spell, tips, clusters, baseLetters, LETTERS };
})();
