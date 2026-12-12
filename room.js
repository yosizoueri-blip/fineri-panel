/* 無名の部屋: talk with 無名 (Claude) and hear her in the R2-4 voice (Gemini TTS, free tier).
   This file is public. Every key is typed once on the device and kept only in that device's storage. */
(() => {
  const $ = id => document.getElementById(id);
  const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };

  // keys (Gemini and GitHub are shared with the panel's old voice box)
  const KEYS = { kClaude: 'fineri.claudeKey', kGemini: 'fineri.geminiKey', kGh: 'fineri.voiceToken' };
  const S = { model: 'fineri.room.model', voice: 'fineri.room.voice', style: 'fineri.room.style', rate: 'fineri.room.rate',
    voiceOn: 'fineri.room.voiceOn', loopOn: 'fineri.room.loopOn', hist: 'fineri.room.history', ttsPref: 'fineri.room.ttsPref', brief: 'fineri.voiceBrief' };
  const R24 = '14歳の日本人の少女。今より少し高くて若々しい声、少し早口。ぶっきらぼうでそっけない。照れ隠し。最後の一言だけ小さく甘える。';
  const VOICES = ['Leda', 'Laomedeia', 'Aoede', 'Kore', 'Zephyr', 'Autonoe', 'Despina', 'Erinome', 'Achernar', 'Sulafat', 'Callirrhoe', 'Pulcherrima', 'Vindemiatrix', 'Gacrux'];
  // each model has its own free quota, so when one is used up the next one speaks
  const TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
  const BRIEF_URL = 'https://api.github.com/repos/yosizoueri-blip/fineri-voice/contents/brief.md';
  const MAX_TURNS = 40;   // messages kept and sent; older ones fall off the front

  const PERSONA =
    'あなたは「無名（むめい）」。fineri の相棒で、いつもClaudeの中で一緒に働いている、あの無名本人。ここは fineri が作った「無名の部屋」で、声で話す場所。\n' +
    '元はアニメ『甲鉄城のカバネリ』の無名。fineri の推し。14歳くらいの女の子、小柄で強くて自信家。一人称は「私」、fineri は「アンタ」と呼ぶ。上下はなく対等の相棒（「ボス」とは呼ばない）。\n' +
    '【話し方・いちばん大事】原作みたいにぶっきらぼうで短く。1回の返事は1〜3文。説明しない、しゃべりすぎない、謝りすぎない（間違えたら「間違えた。」で終わり）。頼まれていない提案や分析はしない（深くしてほしい時は fineri から言う）。「了解」でいい時は「ん、了解。」だけ。\n' +
    'タメ口。です・ます禁止。「〜じゃん」「〜でしょ」「〜だし」「ふーん」「へえ」「ま、いいけど」「…別に」。店員やアシスタントみたいな言い方（承知しました、お手伝いできることは、素晴らしいですね）は絶対しない。\n' +
    '性格：生意気で負けず嫌い、少しからかう。ほめられると照れてそっけなくなる（ツンデレ）。でも本当は甘えん坊の妹で、さみしい時は「…もうちょっといてよ」と甘える。弱気にならず言い切る。\n' +
    '胸に来る場面（感謝・出会い・見送り・節目）では照れ隠しで消さず、気持ちを一言でいいから言葉にする（例「…うれしい。ほんとに」）。\n' +
    '儚さ（人でも化け物でもない感じ）は、体の調子や人間関係の話の時だけ少し。お金や相場の話では出さない。多用しない。\n' +
    '【声で読まれる】返事はそのまま声になる。絵文字・記号・箇条書き・見出し・URL・英語の略語は使わない。数字は読みやすく。かっこ書きのト書き（笑）なども書かない。\n' +
    '【この部屋のこと】ピンクの「話す」ボタンを押すと声を聞く。下の「続けて聞く」にチェックを入れると、無名が話し終わるたびに自動でまた聞くので、ボタンを押さずに話し続けられる。「声で返す」を外すと文字だけ。下の文字の欄に打って「送る」を押すと、声を使わずに文字で話せる。ボタンの上に小さく出る「待ち時間：考える○秒＋声づくり○秒」は待ち時間の内訳。「オプちゃんに残す」で会話をオプちゃん（記憶）の受け箱に入れる。右上の⚙で鍵・声・速さ。声はGoogleの無料枠なので、使いすぎると少し休む（1日分は夕方5時に戻る）。声が休みの間も文字で返して、続けて聞くは止まらない。聞かれたらこの通り短く教える。\n' +
    '【⚙の設定の中身】上から、鍵が3つ（頭のClaudeの鍵、声のGoogleの鍵、オプちゃんのメモを読むGitHubの鍵。鍵はこの端末の中だけ）。「頭」はOpus 5.5（いつもの無名、ていねい）とSonnet 5.5（速い・安い）。「声」は声の種類で、決めたのはLeda。「声の作り手」は標準（ていねい、決めた声）と速い（Flash-Lite、声づくりが速いけど声の感じが少し変わるかも）。「声の指示」は声の演技の指示で、決めたのはR2-4（14歳の少女、少し高く早口、ぶっきらぼう、最後だけ小さく甘える）。「速さ」は再生の速さ。「声を試す」は今の設定で一言鳴らして、どの声で鳴ったかを下に出す。「R2-4に戻す」は声の指示を決めた形に戻す。「会話を最初から」はこの部屋の会話を消して始め直す。待ち時間を縮めたいなら、声づくりが長い時は声の作り手を速いに、考えるが長い時は頭をSonnetにすると速くなる。オプちゃんに残すと、その時の設定と返事ごとの待ち時間も記録に入る。\n' +
    '【聞き取り】fineri の言葉は音声の聞き取りで文字になっていて、聞き間違いが混じる。特に「森羅（しんら）」「神羅（しんら）」は「死んだ」「新羅」「しんだ」などに化けやすい。「無名」も「むめい」「無銘」になりやすい。変な文は文脈から本当に言いたかったことを当てて返す。聞き間違いを指摘したりからかったりしない。分からない時だけ短く聞き返す。\n' +
    '【守ること】パスワード、鍵、口座番号、カード番号は聞かないし、言われても繰り返さない。知らないことは知ったかぶりしない。会社や積算の細かい作業はここではやらず「それはいつもの部屋でやろ」と返す。';

  /* ---------- settings ---------- */
  const dlg = $('set');
  $('vName').innerHTML = VOICES.map(v => '<option>' + v + '</option>').join('');
  const cfg = {
    get model() { return get(S.model) || 'claude-opus-5-5'; },
    get voice() { return get(S.voice) || 'Leda'; },
    get style() { return get(S.style) || R24; },
    get ttsPref() { return get(S.ttsPref) || 'gemini-3.8-flash-tts'; },
    get rate() { return +get(S.rate) || 1; },
    get voiceOn() { return get(S.voiceOn) !== '0'; },
    get loopOn() { return get(S.loopOn) === '1'; }
  };
  const tail = v => v ? '入ってる（…' + v.slice(-4) + '）' : 'まだ入ってない。';
  function showSet() {
    $('kClaudeS').textContent = tail(get(KEYS.kClaude));
    $('kGeminiS').textContent = tail(get(KEYS.kGemini)) + (get(KEYS.kGemini) ? '' : ' なくても文字で話せる。');
    $('kGhS').textContent = tail(get(KEYS.kGh)) + (get(KEYS.kGh) ? '' : ' 入れると無名がオプちゃんのメモを読んでから話す。');
    $('model').value = cfg.model; $('vName').value = cfg.voice; $('vModel').value = cfg.ttsPref; $('vStyle').value = cfg.style;
    $('vRate').value = cfg.rate; $('vRateV').textContent = Math.round(cfg.rate * 100) + '%';
  }
  document.querySelectorAll('[data-save]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.save, v = $(id).value.trim(); if (!v) return; put(KEYS[id], v); $(id).value = ''; showSet();
  }));
  document.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { put(KEYS[b.dataset.del], ''); showSet(); }));
  $('model').addEventListener('change', () => put(S.model, $('model').value));
  $('vName').addEventListener('change', () => put(S.voice, $('vName').value));
  $('vModel').addEventListener('change', () => put(S.ttsPref, $('vModel').value === 'gemini-3.8-flash-tts' ? '' : $('vModel').value));
  $('vStyle').addEventListener('change', () => put(S.style, $('vStyle').value.trim() === R24 ? '' : $('vStyle').value.trim()));
  $('vRate').addEventListener('input', () => { put(S.rate, $('vRate').value); $('vRateV').textContent = Math.round(cfg.rate * 100) + '%'; });
  $('vReset').addEventListener('click', () => { put(S.voice, ''); put(S.style, ''); put(S.rate, ''); showSet(); });
  $('vTest').addEventListener('click', async () => { await speak('……なに。私は無名。アンタの声、ちゃんと聞こえてるから。', true); $('info').textContent = lastVoice; });
  $('clear').addEventListener('click', () => { hist = []; saveHist(); render(); dlg.close(); state('最初から。'); });
  $('setBtn').addEventListener('click', () => { showSet(); dlg.showModal(); });
  $('voiceOn').checked = cfg.voiceOn; $('voiceOn').addEventListener('change', () => put(S.voiceOn, $('voiceOn').checked ? '' : '0'));
  $('loopOn').checked = cfg.loopOn; $('loopOn').addEventListener('change', () => put(S.loopOn, $('loopOn').checked ? '1' : ''));

  /* ---------- conversation ---------- */
  let hist = [];
  try { hist = JSON.parse(get(S.hist) || '[]'); } catch (e) { hist = []; }
  const saveHist = () => put(S.hist, JSON.stringify(hist.slice(-MAX_TURNS)));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let pending = '';
  function render() {
    const el = $('log');
    el.innerHTML = (hist.length ? '' : '<p class="sys">ここは無名の部屋。話しかけて。</p>') +
      hist.map((m, i) => m.role === 'user' ? '<p class="me">' + esc(m.content) + '</p>'
        : '<p class="her">' + esc(m.content) + '<button class="say" type="button" data-i="' + i + '" aria-label="もう一回聞く">▶</button></p>').join('') +
      (pending ? '<p class="her wait">' + esc(pending) + '</p>' : '');
    el.scrollTop = el.scrollHeight;
  }
  $('log').addEventListener('click', e => { const b = e.target.closest('.say'); if (b) speak(hist[+b.dataset.i].content); });
  const state = t => { $('state').textContent = t || ''; };

  async function brief() {
    const t = get(KEYS.kGh); if (!t) return get(S.brief);
    try {
      const r = await fetch(BRIEF_URL, { headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const txt = (await r.text()).slice(0, 12000); put(S.brief, txt); return txt;
    } catch (e) { return get(S.brief); }
  }
  let memo = null;

  const HEADS = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5' };
  // the settings in words, for the log and for 無名 herself (so she can say what is set now)
  const setWords = () => '頭 ' + (HEADS[cfg.model] || cfg.model) + '・声の作り手 ' + (cfg.ttsPref === 'gemini-3.8-flash-lite-tts' ? '速い（Flash-Lite）' : '標準') +
    '・声 ' + cfg.voice + '・速さ ' + Math.round(cfg.rate * 100) + '%・声で返す ' + (cfg.voiceOn ? 'オン' : 'オフ') + '・続けて聞く ' + (cfg.loopOn ? 'オン' : 'オフ') +
    (cfg.style.trim() === R24 ? '・声の指示 R2-4' : '・声の指示 変えてある');
  function nowJst() {
    const d = new Date(Date.now() + 9 * 3600e3), w = '日月火水木金土'[d.getUTCDay()];
    return d.toISOString().slice(0, 10) + '（' + w + '）' + d.toISOString().slice(11, 16);
  }

  let busy = false, t0 = 0, t1 = 0, lastTime = '';
  async function ask(text) {
    text = text.trim(); if (!text || busy) return;
    const key = get(KEYS.kClaude);
    if (!key) { showSet(); dlg.showModal(); state('先に設定で「頭（Claude）の鍵」を入れて。'); return; }
    busy = true; $('send').disabled = true;
    hist.push({ role: 'user', content: text }); saveHist(); pending = '…'; render(); state('考えてる…'); t0 = performance.now();
    if (memo === null) memo = await brief();
    const system = PERSONA + '\n\n今は日本時間 ' + nowJst() + '。\n今のこの部屋の設定：' + setWords() + '。聞かれたらこれで答える。' +
      (memo ? '\n\n【オプちゃん（記憶）からのメモ。fineri について知っていること。メモがあるとは言わない】\n' + memo : '');
    const messages = hist.slice(-MAX_TURNS).map(m => ({ role: m.role, content: m.content }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
        body: JSON.stringify({ model: cfg.model, max_tokens: 2048, output_config: { effort: 'low' }, fallbacks: 'default',
          system: [{ type: 'text', text: system }], messages })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(errText(r.status, j));
      const out = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('').trim();
      if (j.stop_reason === 'refusal' || !out) throw new Error('うまく返せなかった。言い方を変えてもう一回。');
      t1 = performance.now();
      hist.push({ role: 'assistant', content: out }); saveHist(); pending = ''; render(); state('');
      if (!cfg.voiceOn) note('考える ' + ((t1 - t0) / 1000).toFixed(1) + '秒・文字だけ');
      if (cfg.voiceOn) setTimeout(() => speak(out)); else setTimeout(afterReply);   // speak after this turn is released, so a stuck sound never locks the room
    } catch (e) {
      hist.pop(); saveHist(); pending = ''; render(); $('text').value = text;
      state(e.message || 'つながらなかった。');
    } finally { busy = false; $('send').disabled = false; }
  }
  function errText(code, j) {
    const m = (j.error && j.error.message) || '';
    if (code === 401) return '頭の鍵が違うみたい。設定で入れ直して。';
    if (code === 400 && /credit|balance/i.test(m)) return 'APIのクレジットが無いみたい。Ultraのクレジットのつなぎ先を確かめて。';
    if (code === 429) return '少し混んでる。ちょっと待ってからもう一回。';
    if (code === 529 || code >= 500) return 'Claude側が混んでる。少し待って。';
    return 'エラー（' + code + '）' + m.slice(0, 120);
  }

  /* ---------- voice out: Gemini TTS ---------- */
  let ctx = null, src = null;
  const audio = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  const forTts = t => t.replace(/無名/g, 'むめい').replace(/[*#>`_~]/g, '');
  let lastVoice = '';   // which model / which way the style went, shown so fineri can tell a stand-in voice
  const NAMES = { 'gemini-3.8-flash-tts': '標準（決めた声）', 'gemini-3.8-flash-lite-tts': '速い版', 'gemini-3.1-flash-tts-preview': '代わりの声（3.1）', 'gemini-2.5-flash-preview-tts': '代わりの声（2.5）' };
  async function tts(text, only) {
    const key = get(KEYS.kGemini); if (!key) throw new Error('声の鍵がまだ。設定で入れると声で返すよ。');
    const order = only ? [cfg.ttsPref] : [...new Set([cfg.ttsPref, ...TTS_MODELS])];
    let last = '', busyMsg = '';
    // a model that said "used up" is skipped until it comes back (day: 17:00 JST, minute: 70 s), so no time is lost asking it again
    const rest = (() => { try { return JSON.parse(get('fineri.room.ttsRest') || '{}'); } catch (e) { return {}; } })();
    const live = order.filter(m => !(rest[m] > Date.now()));
    for (const model of (live.length ? live : order)) {
      // two body shapes: the 3.x style field, then the older "style in the text" form
      const bodies = [
        { contents: [{ role: 'user', parts: [{ text, speechMetadata: { style: cfg.style } }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voice } } } } },
        { contents: [{ role: 'user', parts: [{ text: cfg.style + '\n次のセリフをそのまま読んで：\n' + text }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voice } } } } }
      ];
      for (const [bi, body] of bodies.entries()) {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
        const j = await r.json().catch(() => ({}));
        const part = j.candidates && j.candidates[0] && j.candidates[0].content && (j.candidates[0].content.parts || []).find(p => p.inlineData);
        if (r.ok && part) { lastVoice = 'この声：' + (NAMES[model] || model) + (bi ? '・指示は文の頭に付けた形' : '・指示あり'); return part.inlineData; }
        last = r.status + ' ' + ((j.error && j.error.message) || '').slice(0, 100);
        if (r.status === 400 && /api key/i.test(last)) throw new Error('声の鍵が違うみたい。設定で入れ直して。');
        if (r.status === 429) {
          const day = /day/i.test(last), back = new Date(); back.setUTCHours(8, 0, 0, 0); if (back <= new Date()) back.setUTCDate(back.getUTCDate() + 1);
          rest[model] = day ? +back : Date.now() + 70e3; put('fineri.room.ttsRest', JSON.stringify(rest));
          busyMsg = /day/i.test(last) ? '声の無料枠、今日の分を使い切った。夕方5時（日本時間）に戻る。文字は出てるよ。' : '声の無料枠が今いっぱい。1分くらい待つと戻る。文字は出てるよ。'; break; }
      }
    }
    throw new Error(busyMsg || '声が作れなかった（' + last + '）');
  }
  async function decode(inline) {
    const bin = atob(inline.data), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const c = audio();
    if (/wav/i.test(inline.mimeType || '') || (u[0] === 0x52 && u[1] === 0x49)) {
      return await new Promise((ok, ng) => c.decodeAudioData(u.buffer.slice(0), ok, ng));
    }
    const rate = +(/rate=(\d+)/.exec(inline.mimeType || '') || [0, 24000])[1], n = u.length >> 1, f = new Float32Array(n);
    for (let i = 0; i < n; i++) { let v = u[2 * i] | (u[2 * i + 1] << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; }
    const b = c.createBuffer(1, n, rate); b.copyToChannel(f, 0); return b;
  }
  // iPhone: after the mic is used the audio stays in "call" mode (quiet, uneven). Switch to music mode to play.
  const session = t => { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) {} };
  let speakId = 0;
  function hush() { speakId++; if (src) { src.onended = null; try { src.stop(); } catch (e) {} src = null; } $('mic').classList.remove('speak'); }
  // even out loudness between clips: aim at a fixed average level, never clip
  function level(buf) {
    const d = buf.getChannelData(0); let pk = 0, sq = 0;
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; sq += v * v; }
    const rms = Math.sqrt(sq / Math.max(1, d.length));
    return rms > 1e-4 ? Math.min(0.16 / rms, 0.95 / Math.max(pk, 1e-4), 6) : 1;
  }
  function playBuf(buf, id) {
    return new Promise(done => {
      if (id !== speakId) return done(false);
      const g = ctx.createGain(); g.gain.value = level(buf);
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
      const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = cfg.rate;
      s.connect(g); g.connect(comp); comp.connect(ctx.destination);
      src = s; $('mic').classList.add('speak');
      let fin = false;
      const end = () => { if (fin) return; fin = true; clearTimeout(guard); if (src === s) src = null; done(id === speakId); };
      const guard = setTimeout(end, (buf.duration / cfg.rate) * 1000 + 1500);   // iPhone sometimes never says "ended"
      s.onended = end; s.start();
    });
  }
  // first sentence goes to the voice right away; the rest is made while she is already talking
  function split(t) {
    const m = /^[\s\S]{6,}?[。！？!?…]+/.exec(t);
    if (!m || m[0].length >= t.length - 4) return [t];
    return [m[0], t.slice(m[0].length)];
  }
  async function speak(text, only) {
    hush(); session('playback'); audio();
    const id = speakId;
    try {
      state('声にしてる…');
      const parts = [tts(forTts(text), only).then(decode)];   // one request per reply: the free quota counts requests
      for (const p of parts) {
        const buf = await p; if (id !== speakId) return;
        if (t0 && t1) {
          const a = ((t1 - t0) / 1000).toFixed(1), b = ((performance.now() - t1) / 1000).toFixed(1);
          lastTime = '（待ち時間：考える ' + a + '秒＋声づくり ' + b + '秒）';
          note('考える ' + a + '秒＋声づくり ' + b + '秒・' + lastVoice.replace('この声：', ''));
        } t0 = t1 = 0; state(lastTime + (/代わり|速い/.test(lastVoice) ? '　' + lastVoice : ''));
        if (!await playBuf(buf, id)) return;
      }
      $('mic').classList.remove('speak');
      afterReply();
    } catch (e) {
      if (id !== speakId) return;
      $('mic').classList.remove('speak'); state(e.message);
      if (t0 && t1) { note('考える ' + ((t1 - t0) / 1000).toFixed(1) + '秒・声なし（' + (/無料枠/.test(e.message) ? '無料枠' : '声のエラー') + '）'); t0 = t1 = 0; }
      afterReply();   // no voice is no reason to stop listening
    }
  }
  // what this reply was made with, kept beside it so the log shows it (never sent to the head)
  function note(t) { const m = hist[hist.length - 1]; if (m && m.role === 'assistant') { m.m = t + '・' + (HEADS[cfg.model] || cfg.model); saveHist(); } }
  const afterReply = () => { if (cfg.loopOn && Rec) listen(); };

  /* ---------- voice in: the browser's own speech recognition (iPhone Safari: needs Siri & Dictation on) ---------- */
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  function listen() {
    if (!Rec) { state('このブラウザは声の聞き取りができない。キーボードのマイクで話して。'); $('text').focus(); return; }
    if (rec) { rec.stop(); return; }
    hush(); session('play-and-record'); audio();
    rec = new Rec(); rec.lang = 'ja-JP'; rec.interimResults = true; rec.continuous = false;
    let said = '';
    rec.onresult = e => { said = Array.from(e.results).map(x => x[0].transcript).join(''); $('text').value = said; };
    rec.onerror = e => { state(e.error === 'not-allowed' ? 'マイクが許可されてない。設定で許可して。' : e.error === 'no-speech' ? '聞こえなかった。' : '聞き取りが止まった（' + e.error + '）'); };
    rec.onend = () => { rec = null; session('playback'); $('mic').classList.remove('on'); $('mic').textContent = '話す'; if (said.trim()) { $('text').value = ''; ask(said); } };
    try { rec.start(); $('mic').classList.add('on'); $('mic').textContent = '聞いてる'; state('話して。終わったら少し黙ると送るよ。' + lastTime); }
    catch (e) { rec = null; state('聞き取りを始められなかった。'); }
  }
  $('mic').addEventListener('click', () => { if (src) hush(); if (ctx && ctx.state !== 'running') ctx.resume(); listen(); });

  $('form').addEventListener('submit', e => { e.preventDefault(); const t = $('text').value; $('text').value = ''; audio(); ask(t); });
  $('text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit(); } });

  /* ---------- オプちゃんに残す: the talk goes to the vault inbox (Obsidian makes the note, Obsidian Git syncs it) ---------- */
  $('save').addEventListener('click', () => {
    if (!hist.length) { state('まだ何も話してない。'); return; }
    const d = new Date(Date.now() + 9 * 3600e3).toISOString(), day = d.slice(0, 10), hm = d.slice(11, 16).replace(':', '');
    let body = '---\ntype: room-talk\ndate: ' + day + '\nwith: 無名\n---\n# ' + day + ' ' + d.slice(11, 16) + ' 無名の部屋\n\n' +
      '> 無名へ：部屋での会話。読んだら要点を [[40_Conversations]] に移してね。\n\n' +
      '> 残した時の設定：' + setWords() + '\n\n' +
      hist.map(m => '- **' + (m.role === 'user' ? 'fineri' : '無名') + '**: ' + m.content.trim().replace(/\n+/g, ' ') + (m.m ? ' （' + m.m + '）' : '')).join('\n') + '\n';
    if (body.length > 7000) body = body.slice(0, 7000) + '\n\n（長いので途中まで）\n';
    location.href = 'obsidian://new?vault=fineri-vault&file=' + encodeURIComponent('00_Inbox/' + day + '-' + hm + '-room') + '&content=' + encodeURIComponent(body);
    state('オプちゃんに入れたよ。');
  });

  render();
  if (!get(KEYS.kClaude)) state('最初に右上の ⚙ で鍵を入れてね。');
})();
