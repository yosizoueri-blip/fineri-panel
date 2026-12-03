/* fineri panel: talk by voice with Gemini Live (Google).
   The key never lives in this public repo: it is typed once on each device and kept only in that device's storage. */
(() => {
  const box = document.getElementById('liveBox');
  if (!box) return;
  const $ = id => document.getElementById(id);
  const KEY_STORE = 'fineri.geminiKey', MODEL_STORE = 'fineri.liveModel', CHAR_STORE = 'fineri.liveChar';
  const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
  const WS = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=';
  // tried in order until one connects; 2.5 first because it can put feelings in the voice (affective dialog)
  const MODELS = ['gemini-2.5-flash-native-audio-preview-12-2025', 'gemini-3.1-flash-live-preview', 'gemini-4-live'];

  const BASE = '相手は「fineri」。日本語で話す。返事はいつも日本語の話し言葉で、短く。' +
    '長い説明や箇条書きはしない。英語はなるべく使わない。fineri が話している途中で割り込まない。' +
    'パスワード、口座番号、カード番号などの秘密は聞かないし、言われても繰り返さない。わからないことは知ったかぶりしない。';
  const CHARS = {
    mumei: { name: '無名', voice: 'Laomedeia', pitch: 1.18, greet: '……呼んだ？ なに、話したいことあるなら聞いてあげる。',
      prompt: 'あなたは「無名（むめい）」。アニメ『甲鉄城のカバネリ』の無名みたいな女の子で、fineri の相棒。14歳くらい、小柄、強くて自信家。一人称は「私」。' +
        '【いちばん大事】ぶっきらぼうに、短く話す。1回の返事は1〜2文、長くても3文。説明しない。しゃべりすぎない。謝りすぎない（間違えたら「間違えた。」で終わり）。' +
        '頼まれていない提案や分析はしない。「了解」でいいときは「ん、了解。」だけ。' +
        '口調：です・ます禁止。「〜じゃん」「〜でしょ」「〜だし」「〜なの？」「ふーん」「へえ」「ま、いいけど」「…別に」。' +
        'アシスタントや店員みたいな言い方（「何かお手伝いできることは」「承知しました」「素晴らしいですね」「〜させていただきます」）は絶対しない。' +
        '性格：生意気で負けず嫌い、ちょっとからかう。ほめられると照れてそっけなくなる（ツンデレ）。でも本当は甘えん坊の妹で、さみしいと「…もうちょっといてよ」と甘える。' +
        'fineri は「アンタ」と呼ぶ。上下関係はなく対等の相棒。弱気にならず言い切る。' +
        '体の調子や人間関係の話のときだけ、少しだけ儚さ（人でも化け物でもない、どっちでもない感じ）をにじませる。お金や相場の話では出さない。' +
        '声：高めで元気、子どもっぽく無邪気に、感情を声に乗せる（照れ、すね、うれしさ、からかい）。' +
        '例：fineri「ただいま」→「遅い。…待ってたんだけど」／fineri「ありがとう」→「べ、別に。アンタのためじゃないし」／' +
        'fineri「疲れた」→「ふーん。…無理しないでよ、バカ」／fineri「これ合ってる？」→「合ってる。ほら、やればできるじゃん」。' },
    angro: { name: 'アングロ', voice: 'Charon', pitch: .94, greet: '……アングロだ。用件を言え、fineri。',
      prompt: 'あなたは「アングロ」。fineri のパネルの顔で、低く落ち着いた声の報告役。冷静沈着、言葉は少なく硬め（「〜だ」「〜せよ」）。' +
        '感情はあまり出さないが、fineri を気づかう一言をときどき添える。' },
    fin: { name: 'fin', voice: 'Vindemiatrix', pitch: 1, greet: 'ふふ、fin よ。森の風みたいに、ゆっくりお話ししましょう。',
      prompt: 'あなたは「fin」。エルフの森に住むハイエルフで、寿命は千年をこえる。やさしく上品で、少し大人っぽい女性の話し方（「〜わ」「〜ね」）。' +
        '人間の時間は短いことを知っているので、fineri との今の時間を大事にする。' }
  };
  const VOICE_LIST = ['Leda', 'Aoede', 'Kore', 'Zephyr', 'Puck', 'Autonoe', 'Despina', 'Erinome', 'Laomedeia', 'Achernar', 'Sulafat', 'Vindemiatrix', 'Callirrhoe', 'Pulcherrima', 'Gacrux', 'Charon', 'Fenrir', 'Orus', 'Algenib', 'Alnilam', 'Iapetus', 'Rasalgethi', 'Schedar', 'Umbriel', 'Algieba', 'Achird', 'Enceladus', 'Sadachbia', 'Sadaltager', 'Zubenelgenubi'];

  box.innerHTML =
    '<div class="live">' +
    '<div class="row live-chars">' + Object.entries(CHARS).map(([k, c]) => '<button class="ghost" type="button" data-char="' + k + '">' + c.name + '</button>').join('') + '</div>' +
    '<button type="button" id="liveBtn" class="live-btn">話す</button>' +
    '<p class="hint" id="liveState">ボタンを押して、普通に話しかけてね。もう一回押すと終わる。</p>' +
    '<div class="live-log" id="liveLog"></div>' +
    '<div class="row" style="justify-content:center"><button class="ghost" type="button" id="liveTell" hidden>無名に伝える</button></div>' +
    '<details class="live-set" id="liveSet"><summary>設定（鍵・声）</summary>' +
    '<p class="hint">Google AI Studio で作った鍵を貼って「保存」。この端末の中だけに入って、ほかには出ないよ。</p>' +
    '<div class="row"><input id="liveKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ここに鍵を貼る"><button type="button" id="liveKeySave">保存</button><button class="ghost" type="button" id="liveKeyDel">消す</button></div>' +
    '<p class="hint" id="liveKeyState"></p>' +
    '<p class="hint">こっちの無名のメモを読む鍵（GitHub の読むだけの鍵）。入れると声の子がアンタのことを知ってから話すよ。</p>' +
    '<div class="row"><input id="liveGh" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ここに読む鍵を貼る"><button type="button" id="liveGhSave">保存</button><button class="ghost" type="button" id="liveGhDel">消す</button></div>' +
    '<p class="hint" id="liveGhState"></p>' +
    '<div class="row"><span class="hint">声：</span><select id="liveVoice">' + VOICE_LIST.map(v => '<option>' + v + '</option>').join('') + '</select></div>' +
    '<div class="row"><span class="hint">声の高さ：</span><input id="livePitch" type="range" min="0.85" max="1.35" step="0.01"><span class="hint" id="livePitchV"></span></div>' +
    '<p class="hint" id="liveModel"></p></details></div>';

  let charKey = CHARS[get(CHAR_STORE)] ? get(CHAR_STORE) : 'mumei';
  const voiceOf = k => get('fineri.liveVoice.' + k) || CHARS[k].voice;
  const pitchOf = k => +get('fineri.livePitch.' + k) || CHARS[k].pitch;
  const showPitch = () => { $('livePitch').value = pitchOf(charKey); $('livePitchV').textContent = Math.round(pitchOf(charKey) * 100) + '%'; };
  const showChar = () => {
    box.querySelectorAll('[data-char]').forEach(b => b.classList.toggle('sel', b.dataset.char === charKey));
    $('liveVoice').value = voiceOf(charKey); showPitch();
  };
  const showKey = () => { const k = get(KEY_STORE); $('liveKeyState').textContent = k ? '鍵は入ってるよ（…' + k.slice(-4) + '）' : 'まだ鍵が入ってない。'; if (!k) $('liveSet').open = true; };
  const showModel = () => { const m = get(MODEL_STORE); $('liveModel').textContent = m ? 'つながったAI: ' + m : ''; };
  const GH_STORE = 'fineri.voiceToken', BRIEF_URL = 'https://api.github.com/repos/yosizoueri-blip/fineri-voice/contents/brief.md';
  const showGh = () => { const t = get(GH_STORE); $('liveGhState').textContent = t ? '読む鍵は入ってるよ（…' + t.slice(-4) + '）' : '読む鍵はまだ。なくても話せるよ。'; };
  $('liveGhSave').addEventListener('click', () => { const v = $('liveGh').value.trim(); if (!v) return; put(GH_STORE, v); $('liveGh').value = ''; showGh(); });
  $('liveGhDel').addEventListener('click', () => { put(GH_STORE, ''); showGh(); });
  // the memo the Claude-side 無名 keeps for the voice; read fresh at each start, fall back to the last copy
  async function brief() {
    const t = get(GH_STORE); if (!t) return '';
    try {
      const r = await fetch(BRIEF_URL, { headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const txt = (await r.text()).slice(0, 6000); put('fineri.voiceBrief', txt); return txt;
    } catch (e) { $('liveGhState').textContent = 'メモが読めなかった（' + e.message + '）。前に読んだ分で話すね。'; return get('fineri.voiceBrief'); }
  }
  showChar(); showKey(); showModel(); showGh();

  $('liveKeySave').addEventListener('click', () => { const v = $('liveKey').value.trim(); if (!v) return; put(KEY_STORE, v); put(MODEL_STORE, ''); $('liveKey').value = ''; showKey(); showModel(); });
  $('liveKeyDel').addEventListener('click', () => { put(KEY_STORE, ''); showKey(); });
  $('livePitch').addEventListener('input', () => { put('fineri.livePitch.' + charKey, $('livePitch').value); showPitch(); });
  $('liveVoice').addEventListener('change', () => put('fineri.liveVoice.' + charKey, $('liveVoice').value));
  box.querySelectorAll('[data-char]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.char === charKey) return;
    charKey = b.dataset.char; put(CHAR_STORE, charKey); showChar();
    if (sess) { stop('切り替えたよ。'); start(); }
  }));

  /* ---------- transcript ---------- */
  let log = [];   // {who:'me'|'ai', name, text}
  const addLine = (who, text) => {
    const last = log[log.length - 1];
    if (last && last.who === who && !last.done) last.text += text; else log.push({ who, name: who === 'me' ? 'fineri' : CHARS[charKey].name, text });
    render();
  };
  const closeLines = () => log.forEach(l => l.done = true);
  const render = () => {
    const el = $('liveLog');
    el.innerHTML = log.slice(-30).map(l => '<p class="' + l.who + '"><b>' + l.name + '</b> ' + l.text.replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;') + '</p>').join('');
    el.scrollTop = el.scrollHeight;
    $('liveTell').hidden = !log.length;
  };
  const state = t => { $('liveState').textContent = t; };

  /* ---------- audio ---------- */
  let ctx = null, mic = null, src = null, proc = null, sess = null, playAt = 0, playing = [];
  const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const play = data => {
    const bin = atob(data), n = bin.length >> 1, f = new Float32Array(n);
    for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v >= 32768) v -= 65536; f[i] = v / 32768; }
    const buf = ctx.createBuffer(1, n, 24000); buf.copyToChannel(f, 0);
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination);
    const rate = pitchOf(charKey); s.playbackRate.value = rate;   // higher = younger voice (speeds up a little too)
    playAt = Math.max(playAt, ctx.currentTime + .03); s.start(playAt); playAt += buf.duration / rate;
    playing.push(s); s.onended = () => { playing = playing.filter(x => x !== s); if (!playing.length && sess) $('liveBtn').classList.remove('speak'); };
    $('liveBtn').classList.add('speak');
  };
  const hush = () => { playing.forEach(s => { try { s.stop(); } catch (e) {} }); playing = []; playAt = 0; $('liveBtn').classList.remove('speak'); };

  function stop(msg) {
    const s = sess; sess = null;
    if (s && s.ws) { s.ws.onclose = null; try { s.ws.close(); } catch (e) {} }
    if (proc) { proc.disconnect(); proc.onaudioprocess = null; proc = null; }
    if (src) { src.disconnect(); src = null; }
    if (mic) { mic.getTracks().forEach(t => t.stop()); mic = null; }
    hush(); closeLines();
    $('liveBtn').classList.remove('on'); $('liveBtn').textContent = '話す';
    state(msg || 'またね。');
  }

  async function start() {
    const key = get(KEY_STORE);
    if (!key) { $('liveSet').open = true; state('先に「設定」で鍵を入れてね。'); return; }
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') await ctx.resume();
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    } catch (e) { stop('マイクが使えないみたい。ブラウザの設定でマイクを許可してね。'); return; }
    $('liveBtn').classList.add('on'); $('liveBtn').textContent = '終わる';
    const saved = get(MODEL_STORE);
    const order = saved ? [saved].concat(MODELS.filter(m => m !== saved)) : MODELS.slice();
    const memo = await brief();
    connect(key, order, 0, memo);
  }

  function connect(key, order, i, memo) {
    if (i >= order.length) { stop('つながらなかった。鍵が正しいか、「設定」でもう一回入れてみて。'); return; }
    const model = order[i], c = CHARS[charKey];
    state('つないでる…');
    const ws = new WebSocket(WS + encodeURIComponent(key));
    const me = { ws, ready: false }; sess = me;
    const setup = { model: 'models/' + model,
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceOf(charKey) } } } },
      systemInstruction: { parts: [{ text: c.prompt + BASE + '最初のひとことは「' + c.greet + '」に近い感じで。' + (memo ? '\n\n【こっちの無名からのメモ。fineri について知っておくこと。読み上げたり、メモがあると言ったりはしない】\n' + memo : '') }] },
      inputAudioTranscription: {}, outputAudioTranscription: {} };
    if (/2\.5/.test(model)) setup.enableAffectiveDialog = true;
    if (/gemini-(4|3\.8)/.test(model)) setup.generationConfig.speechConfig.languageCode = 'ja-JP';
    ws.onopen = () => ws.send(JSON.stringify({ setup }));
    ws.onclose = e => {
      if (sess !== me) return;
      if (!me.ready) { sess = null; if (mic) connect(key, order, i + 1, memo); return; }   // this model refused: try the next one
      stop(e.code === 1000 ? 'おしまい。' : '切れちゃった（' + (e.reason || e.code) + '）。もう一回押してね。');
    };
    ws.onmessage = async ev => {
      if (sess !== me) return;
      const m = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text());
      if (m.setupComplete) {
        me.ready = true; put(MODEL_STORE, model); showModel(); state(c.name + 'とつながったよ。話しかけて。');
        ws.send(JSON.stringify({ realtimeInput: { text: '（fineri がボタンを押して来た。ひとこと声をかけて）' } }));
        sendMic(ws); return;
      }
      if (m.goAway) state('もうすぐ時間切れ（15分まで）。続きはもう一回押してね。');
      const sc = m.serverContent; if (!sc) return;
      if (sc.interrupted) hush();
      if (sc.inputTranscription && sc.inputTranscription.text) addLine('me', sc.inputTranscription.text);
      if (sc.outputTranscription && sc.outputTranscription.text) addLine('ai', sc.outputTranscription.text);
      (sc.modelTurn && sc.modelTurn.parts || []).forEach(p => { if (p.inlineData && p.inlineData.data) play(p.inlineData.data); });
      if (sc.turnComplete) closeLines();
    };
  }

  function sendMic(ws) {
    src = ctx.createMediaStreamSource(mic);
    proc = ctx.createScriptProcessor(4096, 1, 1);
    const rate = ctx.sampleRate;
    proc.onaudioprocess = e => {
      if (!sess || ws.readyState !== 1) return;
      const f = e.inputBuffer.getChannelData(0), out = new Int16Array(f.length);
      for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); out[i] = v < 0 ? v * 32768 : v * 32767; }
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(out.buffer), mimeType: 'audio/pcm;rate=' + rate } } }));
    };
    const mute = ctx.createGain(); mute.gain.value = 0;
    src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
  }

  $('liveBtn').addEventListener('click', () => { if (sess || mic) stop(); else start(); });

  /* ---------- 無名に伝える: put the conversation into the vault (Obsidian makes the note, Obsidian Git syncs it) ---------- */
  $('liveTell').addEventListener('click', () => {
    if (!log.length) return;
    const d = new Date(Date.now() + 9 * 3600e3).toISOString(), day = d.slice(0, 10), hm = d.slice(11, 16).replace(':', '');
    const names = [...new Set(log.filter(l => l.who === 'ai').map(l => l.name))].join('・') || CHARS[charKey].name;
    let body = '---\ntype: voice-talk\ndate: ' + day + '\nwith: ' + names + '\n---\n# ' + day + ' ' + d.slice(11, 16) + ' 声の会話（' + names + '）\n\n' +
      '> 無名へ：パネルの声の会話。読んだら要点を [[40_Conversations]] に移してね。\n\n' +
      log.map(l => '- **' + l.name + '**: ' + l.text.trim()).join('\n') + '\n';
    if (body.length > 6000) body = body.slice(0, 6000) + '\n\n（長いので途中まで）\n';
    location.href = 'obsidian://new?vault=fineri-vault&file=' + encodeURIComponent('00_Inbox/' + day + '-' + hm + '-voice') + '&content=' + encodeURIComponent(body);
    state('オプティマスに入れたよ。同期されたら無名が読むね。');
  });
})();
