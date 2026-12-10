/* =========================================================
   レビューモード（確認用の「修正コメント」機能）
   ・たたき台を確認する人が、直したい場所を押してコメントを残せる
   ・コメントは見ている人のブラウザ内に保存される（サーバーには送られない）
   ・「一覧を見る・送る」から、コピーまたはファイル保存で担当者へ送ってもらう
   ・正式公開のときは site.js の REVIEW_MODE を false にする（このファイルは読み込まれなくなる）
   ========================================================= */
(function () {
  if (window.__rvLoaded) return;
  window.__rvLoaded = true;

  /* ---------- ページと版の判定 ---------- */
  var seg = location.pathname.split("/");
  var PAGE = (seg.pop() || "index.html").toLowerCase();
  var VER = seg.pop() || "site";
  var BASE = location.origin + seg.join("/") + "/" + VER + "/";
  var VER_LABEL = /^v(\d+)$/.test(VER) ? "第" + RegExp.$1 + "版" : VER;
  var PAGE_NAME = PAGE === "index.html" ? "トップページ" : (document.title.split("|")[0] || PAGE).trim();

  /* ---------- 保存（ブラウザ内） ---------- */
  var KEY = "rv-100nennou-" + VER, mem = null, storageOk = true;
  function load() {
    try { var s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (e) { storageOk = false; }
    return mem || { name: "", seq: 0, seen: false, items: [] };
  }
  function save() {
    mem = st;
    try { localStorage.setItem(KEY, JSON.stringify(st)); storageOk = true; } catch (e) { storageOk = false; }
  }
  var st = load();

  /* ---------- 小道具 ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function byId(id) { for (var i = 0; i < st.items.length; i++) if (st.items[i].id === id) return st.items[i]; return null; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function stamp(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, "\\$&"); }

  /* ---------- 見た目 ---------- */
  var css = ""
    + ".rv-ui,.rv-ui *{box-sizing:border-box;font-family:'Noto Sans JP','Hiragino Sans','Yu Gothic UI',Meiryo,sans-serif;letter-spacing:0}"
    + "body.rv-on{padding-bottom:84px}"
    + ".rv-bar{position:fixed;left:0;right:0;bottom:0;z-index:9000;display:flex;gap:10px;justify-content:center;align-items:stretch;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:#1c2a25;box-shadow:0 -4px 18px rgba(0,0,0,.22)}"
    + ".rv-b{appearance:none;border:2px solid #c9d2cd;background:#fff;color:#1c2a25;font-size:16px;font-weight:700;line-height:1.35;min-height:52px;padding:8px 18px;border-radius:12px;cursor:pointer;text-align:center}"
    + ".rv-b:hover{background:#f1f5f3}"
    + ".rv-b:focus-visible,.rv-pin:focus-visible{outline:3px solid #ffbf47;outline-offset:2px}"
    + ".rv-b.rv-main{background:#c8321e;border-color:#c8321e;color:#fff;font-size:17px}"
    + ".rv-b.rv-main:hover{background:#a92816}"
    + ".rv-b.rv-del{border-color:transparent;background:transparent;color:#a92816;font-weight:500;text-decoration:underline;min-height:44px}"
    + ".rv-bar .rv-b{border-color:transparent}"
    + ".rv-bar .rv-ghost{background:transparent;color:#fff;border-color:#6f8279}"
    + ".rv-bar .rv-ghost:hover{background:#2c3f38}"
    + ".rv-nw{display:inline-block;white-space:nowrap}"
    + ".rv-cnt{display:inline-block;margin-left:8px;background:#c8321e;color:#fff;border-radius:999px;padding:1px 10px;font-size:14px}"
    + ".rv-cnt.zero{background:#8a9790}"
    + "@media (max-width:640px){.rv-bar{gap:6px;padding-left:8px;padding-right:8px}.rv-bar .rv-b{font-size:13px;padding:6px 8px;flex:1 1 0}.rv-bar .rv-b.rv-main{font-size:14px;flex:1.5 1 0}.rv-bar .rv-ghost{flex:.7 1 0}.rv-cnt{display:block;margin:2px auto 0;width:max-content;font-size:12px}}"
    + ".rv-mode{position:fixed;left:0;right:0;top:0;z-index:9100;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;padding:10px 12px;background:#c8321e;color:#fff;font-size:17px;font-weight:700;line-height:1.4;box-shadow:0 4px 18px rgba(0,0,0,.25)}"
    + ".rv-mode[hidden],.rv-back[hidden],.rv-toast[hidden],.rv-hl[hidden],.rv-ui [hidden]{display:none}"
    + ".rv-mode .rv-b{min-height:44px;font-size:15px;padding:6px 14px;border-color:#fff}"
    + "body.rv-picking,body.rv-picking *{cursor:crosshair!important}"
    + "body.rv-picking .rv-ui,body.rv-picking .rv-ui *{cursor:pointer!important}"
    + ".rv-hl{position:absolute;z-index:8900;pointer-events:none;border:3px solid #c8321e;background:rgba(200,50,30,.10);border-radius:6px}"
    + ".rv-pins{position:absolute;left:0;top:0;width:0;height:0;z-index:8800}"
    + ".rv-pin{position:absolute;transform:translate(-50%,-50%);min-width:32px;height:32px;padding:0 6px;border-radius:999px;border:3px solid #fff;background:#c8321e;color:#fff;font-size:15px;font-weight:700;line-height:26px;text-align:center;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.4)}"
    + ".rv-back{position:fixed;inset:0;z-index:9500;background:rgba(16,26,22,.6);display:flex;align-items:center;justify-content:center;padding:14px}"
    + ".rv-dlg{background:#fff;color:#1c2a25;width:min(640px,100%);max-height:calc(100vh - 28px);max-height:calc(100dvh - 28px);overflow:auto;border-radius:18px;padding:24px 24px 20px;font-size:16px;line-height:1.75;box-shadow:0 20px 60px rgba(0,0,0,.4)}"
    + ".rv-dlg h2{margin:0 0 14px;font-size:22px;line-height:1.4;color:#1c2a25}"
    + ".rv-dlg h2 small{font-size:15px;font-weight:500;color:#5a6a63;margin-left:6px}"
    + ".rv-dlg h3{margin:22px 0 8px;font-size:17px;line-height:1.5;color:#1c2a25;border-left:5px solid #c8321e;padding-left:10px}"
    + ".rv-dlg h3 a{font-size:14px;font-weight:500;margin-left:10px;color:#1b5e4a}"
    + ".rv-dlg p{margin:0 0 12px}"
    + ".rv-dlg label{display:block;font-weight:700;margin:16px 0 6px}"
    + ".rv-dlg textarea,.rv-dlg input[type=text]{width:100%;font:inherit;font-size:17px;line-height:1.7;color:#1c2a25;background:#fff;border:2px solid #9aa8a1;border-radius:10px;padding:10px 12px}"
    + ".rv-dlg textarea{min-height:150px;resize:vertical}"
    + ".rv-dlg textarea:focus,.rv-dlg input[type=text]:focus{outline:3px solid #ffbf47;border-color:#1c2a25}"
    + ".rv-target{background:#f3f6f4;border-radius:10px;padding:10px 14px;font-size:15px;line-height:1.6;word-break:break-all}"
    + ".rv-target small{display:block;font-size:13px;color:#5a6a63;font-weight:700}"
    + ".rv-target span{color:#5a6a63;font-size:14px}"
    + ".rv-err{color:#a92816;font-weight:700;margin:10px 0 0!important}"
    + ".rv-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px;align-items:center}"
    + ".rv-acts .rv-main{flex:1 1 200px}"
    + ".rv-steps{list-style:none;margin:0 0 16px;padding:0;counter-reset:rv}"
    + ".rv-steps li{counter-increment:rv;position:relative;padding:10px 0 10px 54px;font-size:18px;line-height:1.6;border-bottom:1px solid #e3e8e5}"
    + ".rv-steps li::before{content:counter(rv);position:absolute;left:0;top:9px;width:38px;height:38px;border-radius:999px;background:#c8321e;color:#fff;font-weight:700;font-size:19px;line-height:38px;text-align:center}"
    + ".rv-steps b{color:#a92816}"
    + ".rv-note{background:#fff7e0;border-radius:10px;padding:10px 14px;font-size:15px;line-height:1.7}"
    + ".rv-item{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #e3e8e5}"
    + ".rv-no{flex:none;width:34px;height:34px;border-radius:999px;background:#c8321e;color:#fff;font-size:15px;line-height:34px;text-align:center}"
    + ".rv-lab{font-size:14px;color:#5a6a63;line-height:1.6;word-break:break-all}"
    + ".rv-com{font-size:17px;line-height:1.7;white-space:pre-wrap;word-break:break-word;margin:2px 0 4px}"
    + ".rv-mini button{appearance:none;border:0;background:none;color:#1b5e4a;font:inherit;font-size:15px;text-decoration:underline;cursor:pointer;padding:6px 14px 6px 0}"
    + ".rv-empty{background:#f3f6f4;border-radius:10px;padding:18px;text-align:center}"
    + ".rv-send{margin-top:24px;background:#f3f6f4;border-radius:14px;padding:18px}"
    + ".rv-send h3{margin-top:0}"
    + ".rv-send .rv-b{display:block;width:100%;margin-top:10px}"
    + ".rv-msg{margin-top:14px;background:#e3f3ea;border:2px solid #1b5e4a;border-radius:10px;padding:12px 14px;font-size:16px;line-height:1.7}"
    + ".rv-msg textarea{margin-top:8px;font-size:14px;min-height:140px}"
    + ".rv-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9300;width:max-content;max-width:calc(100vw - 24px);background:#1b5e4a;color:#fff;font-size:16px;font-weight:700;line-height:1.6;padding:12px 20px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.3);text-align:center}"
    + "@media print{.rv-ui{display:none!important}body.rv-on{padding-bottom:0}}";
  document.head.appendChild(el("style", null, css));

  /* ---------- 部品を置く ---------- */
  var root = el("div", "rv-ui");
  root.innerHTML =
      '<div class="rv-mode" hidden><span>直したい場所を押してください</span>'
    + '<button type="button" class="rv-b" data-a="whole">ページ全体にコメントする</button>'
    + '<button type="button" class="rv-b" data-a="stop">やめる</button></div>'
    + '<div class="rv-hl" hidden></div>'
    + '<div class="rv-toast" role="status" hidden></div>'
    + '<div class="rv-bar" role="region" aria-label="修正コメント">'
    + '<button type="button" class="rv-b rv-main" data-a="pick">修正コメントを書く</button>'
    + '<button type="button" class="rv-b" data-a="list"><span class="rv-nw">一覧を見る</span><span class="rv-nw">・送る</span><span class="rv-cnt zero">0件</span></button>'
    + '<button type="button" class="rv-b rv-ghost" data-a="help">使い方</button></div>'
    + '<div class="rv-back" hidden><div class="rv-dlg" role="dialog" aria-modal="true" aria-label="修正コメント"></div></div>';
  document.body.appendChild(root);
  var pins = el("div", "rv-ui rv-pins");
  document.body.appendChild(pins);
  document.body.classList.add("rv-on");

  var modeBar = root.querySelector(".rv-mode"), hl = root.querySelector(".rv-hl"), toastEl = root.querySelector(".rv-toast"),
      back = root.querySelector(".rv-back"), dlg = root.querySelector(".rv-dlg"), cnt = root.querySelector(".rv-cnt");
  var picking = false, cur = null, curNew = false, toastTimer = 0;

  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, 6000);
  }
  function openDlg(html) { dlg.innerHTML = html; back.hidden = false; dlg.scrollTop = 0; }
  function closeDlg() { back.hidden = true; dlg.innerHTML = ""; cur = null; }

  /* ---------- 場所の特定 ---------- */
  var INLINE = /^(span|b|strong|em|i|small|br|wbr|time|sup|sub|mark|u|svg|path|circle|rect|line|g|polyline|polygon|ellipse)$/i;
  function pickTarget(t) {
    if (!t || t.nodeType !== 1) return null;
    if (t.closest(".rv-ui")) return null;
    while (t.parentElement && INLINE.test(t.tagName) && !(t.matches && t.matches(".btn,.tag"))) t = t.parentElement;
    if (t === document.documentElement) t = document.body;
    return t;
  }
  function selectorOf(e) {
    if (e === document.body) return "body";
    var parts = [], rooted = false;
    while (e && e !== document.body) {
      if (e.id) { parts.unshift("#" + cssEsc(e.id)); rooted = true; break; }
      var i = 1, s = e;
      while ((s = s.previousElementSibling)) if (s.tagName === e.tagName) i++;
      parts.unshift(e.tagName.toLowerCase() + ":nth-of-type(" + i + ")");
      e = e.parentElement;
    }
    return (rooted ? "" : "body > ") + parts.join(" > ");
  }
  function labelOf(e) {
    var t = e.tagName;
    if (t === "IMG") return "写真・画像「" + (e.alt || "説明なし") + "」";
    var kind = /^H[1-6]$/.test(t) ? "見出し"
      : (t === "A" || t === "BUTTON") ? (e.classList.contains("btn") || t === "BUTTON" ? "ボタン" : "リンク")
      : t === "P" ? "文章" : t === "LI" ? "項目" : (t === "TD" || t === "TH") ? "表のマス" : "このあたり";
    var s = (e.innerText || e.textContent || "").replace(/\s+/g, " ").trim();
    if (s.length > 60) s = s.slice(0, 60) + "…";
    return kind + (s ? "「" + s + "」" : "");
  }
  function whereOf(e) {
    if (e.closest("header.topbar")) return "ページ上部のメニュー";
    if (e.closest("footer.site")) return "ページ最下部（フッター）";
    var sec = e.closest("section");
    var hd = sec && sec.querySelector("h1,h2,h3");
    if (!hd || hd === e || hd.contains(e)) return "";
    var s = (hd.innerText || hd.textContent || "").replace(/\s+/g, " ").trim();
    return s.length > 40 ? s.slice(0, 40) + "…" : s;
  }

  /* ---------- コメントを書くモード ---------- */
  function startPick() { picking = true; modeBar.hidden = false; document.body.classList.add("rv-picking"); }
  function stopPick() { picking = false; modeBar.hidden = true; hl.hidden = true; document.body.classList.remove("rv-picking"); }

  document.addEventListener("mousemove", function (e) {
    if (!picking) return;
    var t = pickTarget(e.target);
    if (!t || t === document.body) { hl.hidden = true; return; }
    var r = t.getBoundingClientRect();
    hl.style.left = (r.left + window.scrollX - 3) + "px"; hl.style.top = (r.top + window.scrollY - 3) + "px";
    hl.style.width = (r.width + 6) + "px"; hl.style.height = (r.height + 6) + "px";
    hl.hidden = false;
  }, true);

  document.addEventListener("click", function (e) {
    if (!picking) return;
    if (e.target.closest && e.target.closest(".rv-ui")) return;
    e.preventDefault(); e.stopPropagation();
    var t = pickTarget(e.target);
    if (!t) return;
    var r = t.getBoundingClientRect();
    var item = {
      id: "c" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
      page: PAGE, pageName: PAGE_NAME, sel: selectorOf(t), label: labelOf(t), where: whereOf(t),
      fx: r.width ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0,
      fy: r.height ? Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) : 0,
      vw: window.innerWidth, vh: window.innerHeight, comment: ""
    };
    stopPick();
    openEditor(item, true);
  }, true);

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (picking) stopPick();
  });

  /* ---------- コメントの入力 ---------- */
  function openEditor(item, isNew) {
    openDlg(
        '<h2>修正コメント' + (isNew ? "" : "<small>No." + item.no + "</small>") + '</h2>'
      + '<div class="rv-target"><small>コメントする場所</small>' + esc(item.pageName) + "　" + esc(item.label)
      + (item.where ? '<br><span>「' + esc(item.where) + '」のあたり</span>' : "") + '</div>'
      + '<label for="rv-text">どのように直したいかをご記入ください</label>'
      + '<textarea id="rv-text" placeholder="例）「〇〇」を「△△」に変えてください&#10;例）この写真を別のものにしたい">' + esc(item.comment) + '</textarea>'
      + '<label for="rv-name">お名前</label>'
      + '<input id="rv-name" type="text" autocomplete="name" placeholder="例）山田" value="' + esc(st.name) + '">'
      + '<p class="rv-err" hidden>コメントをご記入ください。</p>'
      + '<div class="rv-acts"><button type="button" class="rv-b rv-main" data-a="save">保存する</button>'
      + '<button type="button" class="rv-b" data-a="cancel">キャンセル</button>'
      + (isNew ? "" : '<button type="button" class="rv-b rv-del" data-a="del">このコメントを消す</button>') + '</div>');
    cur = item; curNew = isNew;
    var ta = dlg.querySelector("#rv-text");
    setTimeout(function () { try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {} }, 30);
  }
  function saveEditor() {
    var text = dlg.querySelector("#rv-text").value.replace(/\s+$/, "");
    if (!text.trim()) { dlg.querySelector(".rv-err").hidden = false; dlg.querySelector("#rv-text").focus(); return; }
    st = load();
    st.name = dlg.querySelector("#rv-name").value.trim();
    var item = cur, wasNew = curNew;
    if (wasNew) {
      st.seq = (st.seq || 0) + 1; item.no = st.seq; item.ts = new Date().toISOString(); item.comment = text;
      st.items.push(item);
    } else {
      var saved = byId(item.id);
      if (saved) { saved.comment = text; saved.edited = new Date().toISOString(); }
    }
    save(); closeDlg(); render();
    toast(storageOk
      ? (wasNew ? "保存しました（合計 " + st.items.length + " 件）。つづけて書くときは、もう一度「修正コメントを書く」を押してください。" : "コメントを書き直しました。")
      : "このブラウザではコメントを保存できません。画面を閉じる前に「一覧を見る・送る」から送ってください。");
  }
  function removeItem(id) {
    st = load();
    st.items = st.items.filter(function (x) { return x.id !== id; });
    save(); render();
  }

  /* ---------- 一覧と送付 ---------- */
  function groups() {
    var order = [], map = {};
    st.items.forEach(function (it) {
      if (!map[it.page]) { map[it.page] = { page: it.page, name: it.pageName, items: [] }; order.push(map[it.page]); }
      map[it.page].items.push(it);
    });
    return order;
  }
  function openList(msgHtml) {
    st = load();
    var n = st.items.length;
    var html = '<h2>修正コメント一覧<small>全 ' + n + ' 件</small></h2>';
    if (!n) {
      html += '<p class="rv-empty">まだコメントはありません。<br>画面の下の赤いボタン「修正コメントを書く」を押して、直したい場所を選んでください。</p>';
    } else {
      groups().forEach(function (g) {
        html += "<h3>" + esc(g.name) + (g.page === PAGE ? "" : '<a href="' + esc(g.page) + '">このページを開く</a>') + "</h3>";
        g.items.forEach(function (it) {
          html += '<div class="rv-item"><b class="rv-no">' + it.no + '</b><div>'
            + '<div class="rv-lab">' + esc(it.label) + (it.where ? "（「" + esc(it.where) + "」のあたり）" : "") + '</div>'
            + '<div class="rv-com">' + esc(it.comment) + '</div>'
            + '<div class="rv-mini"><button type="button" data-a="edit" data-id="' + it.id + '">書き直す</button>'
            + '<button type="button" data-a="del1" data-id="' + it.id + '">消す</button></div></div></div>';
        });
      });
      html += '<div class="rv-send"><h3>コメントを送る</h3>'
        + '<p>すべて書き終えたら、次のどちらかの方法で担当者へお送りください。</p>'
        + '<button type="button" class="rv-b rv-main" data-a="copy">コピーする（メールやSlackに貼り付けて送る）</button>'
        + '<button type="button" class="rv-b" data-a="file">ファイルに保存する（メールやSlackに添付して送る）</button>'
        + '<div class="rv-msg"' + (msgHtml ? "" : " hidden") + '>' + (msgHtml || "") + '</div></div>';
    }
    html += '<div class="rv-acts"><button type="button" class="rv-b" data-a="close">閉じる</button>'
      + (n ? '<button type="button" class="rv-b rv-del" data-a="clear">すべてのコメントを消す</button>' : "") + '</div>';
    openDlg(html);
    if (msgHtml) { var m = dlg.querySelector(".rv-msg"); if (m && m.scrollIntoView) m.scrollIntoView({ block: "nearest" }); }
  }
  function exportText() {
    var L = [], T = [];
    L.push("【100年脳サイト 修正コメント】");
    L.push("対象：" + VER_LABEL + "　" + BASE);
    L.push("記入者：" + (st.name || "（未記入）"));
    L.push("作成日時：" + stamp(new Date()) + "　全 " + st.items.length + " 件");
    groups().forEach(function (g) {
      L.push(""); L.push("■ " + g.name + "（" + g.page + "）");
      g.items.forEach(function (it) {
        L.push("No." + it.no + "　場所：" + it.label + (it.where ? "（「" + it.where + "」のあたり）" : ""));
        it.comment.split("\n").forEach(function (ln, i) { L.push((i ? "　　　　　　" : "　コメント：") + ln); });
        T.push("#" + it.no + " | " + it.page + " | " + it.sel + " | " + Math.round(it.fx * 100) + "," + Math.round(it.fy * 100) + " | " + it.vw + "x" + it.vh + " | " + it.ts);
      });
    });
    L.push(""); L.push("--- 以下は作業用の情報です（消さずにそのままお送りください） ---");
    return L.concat(T).join("\r\n");
  }
  function doCopy() {
    var text = exportText();
    var ok = '<b>コピーしました。</b><br>メールやSlackの入力欄を開いて「貼り付け」をし、そのまま送ってください。<br>'
      + 'パソコン：Ctrl キーを押しながら V キー（Mac は command キーと V キー）<br>スマホ：入力欄を長押しして「ペースト」または「貼り付け」';
    var ng = '<b>自動でコピーできませんでした。</b><br>下の文章を押すと全体が選ばれます。そのままコピーして、メールやSlackに貼り付けてください。'
      + '<textarea readonly id="rv-out">' + esc(text) + '</textarea>';
    function fallback() {
      var ta = el("textarea"); ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;top:0"; root.appendChild(ta); ta.select();
      var done = false; try { done = document.execCommand("copy"); } catch (e) {}
      root.removeChild(ta); openList(done ? ok : ng);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { openList(ok); }, fallback);
    else fallback();
  }
  function doFile() {
    var d = new Date(), name = "100年脳サイト_修正コメント_" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "_" + pad(d.getHours()) + pad(d.getMinutes()) + ".txt";
    var url = URL.createObjectURL(new Blob(["﻿" + exportText()], { type: "text/plain;charset=utf-8" }));
    var a = el("a"); a.href = url; a.download = name; root.appendChild(a); a.click(); root.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    openList('<b>ファイルを保存しました。</b><br>ファイル名：' + esc(name) + '<br>「ダウンロード」フォルダに入っています。メールやSlackに添付して送ってください。');
  }
  function openHelp() {
    openDlg('<h2>修正コメントの書き方</h2>'
      + '<p>このページは確認用です。直したいところに、画面の上から直接コメントを書けます。</p>'
      + '<ol class="rv-steps"><li>画面の下にある赤いボタン<b>「修正コメントを書く」</b>を押す</li>'
      + '<li><b>直したい場所</b>を押す（文章・見出し・写真など）</li>'
      + '<li>コメントを書いて<b>「保存する」</b>を押す</li>'
      + '<li>すべて書き終えたら<b>「一覧を見る・送る」</b>を押して送る</li></ol>'
      + '<p class="rv-note">コメントを書いた場所には、赤い丸の番号が付きます。番号を押すと書き直せます。<br>'
      + 'コメントは、いまお使いの機器（パソコンやスマホ）の中に保存されます。途中で画面を閉じても、同じ機器で開けば続きから書けます。</p>'
      + '<div class="rv-acts"><button type="button" class="rv-b rv-main" data-a="close">はじめる</button></div>');
    if (!st.seen) { st.seen = true; save(); }
  }

  /* ---------- 番号ピン ---------- */
  function render() {
    var n = st.items.length;
    cnt.textContent = n + "件"; cnt.className = "rv-cnt" + (n ? "" : " zero");
    pins.innerHTML = "";
    st.items.forEach(function (it) {
      if (it.page !== PAGE) return;
      var b = el("button", "rv-pin"); b.type = "button"; b.textContent = it.no;
      b.setAttribute("data-a", "edit"); b.setAttribute("data-id", it.id);
      b.setAttribute("aria-label", "修正コメント No." + it.no + " を開く");
      b.title = it.comment;
      pins.appendChild(b);
    });
    place();
  }
  function place() {
    var list = pins.children;
    for (var i = 0; i < list.length; i++) {
      var it = byId(list[i].getAttribute("data-id")), t = null;
      try { t = it && it.sel ? document.querySelector(it.sel) : null; } catch (e) {}
      if (!t) { list[i].style.display = "none"; continue; }
      var r = t.getBoundingClientRect();
      if (!r.width && !r.height) { list[i].style.display = "none"; continue; }
      var whole = t === document.body;
      var x = whole ? window.innerWidth - 30 : r.left + r.width * it.fx;
      var y = whole ? 150 + 38 * i : r.top + window.scrollY + r.height * it.fy;
      list[i].style.display = "";
      list[i].style.left = Math.min(Math.max(x + window.scrollX, 20), document.documentElement.scrollWidth - 20) + "px";
      list[i].style.top = Math.max(y, 20) + "px";
    }
  }
  var raf = 0;
  function placeSoon() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; place(); }); }
  window.addEventListener("resize", placeSoon);
  window.addEventListener("scroll", placeSoon, { passive: true });
  window.addEventListener("load", placeSoon);
  window.addEventListener("storage", function (e) { if (e.key === KEY && back.hidden) { st = load(); render(); } });

  /* ---------- ボタン ---------- */
  function onAction(e) {
    var b = e.target.closest ? e.target.closest("[data-a]") : null;
    if (!b) return;
    var a = b.getAttribute("data-a"), id = b.getAttribute("data-id");
    if (a === "pick") { startPick(); }
    else if (a === "stop") { stopPick(); }
    else if (a === "whole") {
      stopPick();
      openEditor({ id: "c" + Date.now().toString(36), page: PAGE, pageName: PAGE_NAME, sel: "body", label: "ページ全体", where: "", fx: 0, fy: 0, vw: window.innerWidth, vh: window.innerHeight, comment: "" }, true);
    }
    else if (a === "list") { stopPick(); openList(); }
    else if (a === "help") { stopPick(); openHelp(); }
    else if (a === "close" || a === "cancel") { closeDlg(); }
    else if (a === "save") { saveEditor(); }
    else if (a === "edit") { stopPick(); st = load(); var it = byId(id); if (it) openEditor(it, false); }
    else if (a === "del") { if (cur && confirm("このコメントを消しますか？")) { var cid = cur.id; closeDlg(); removeItem(cid); toast("コメントを消しました。"); } }
    else if (a === "del1") { if (confirm("このコメントを消しますか？")) { removeItem(id); openList(); } }
    else if (a === "clear") { if (confirm("すべてのコメントを消します。元に戻せません。\nまだ送っていない場合は、先に送ってください。\n\n消してよろしいですか？")) { st.items = []; save(); render(); openList(); } }
    else if (a === "copy") { doCopy(); }
    else if (a === "file") { doFile(); }
  }
  root.addEventListener("click", onAction);
  pins.addEventListener("click", onAction);
  dlg.addEventListener("click", function (e) { if (e.target && e.target.id === "rv-out") e.target.select(); });

  render();
  if (!st.seen) openHelp();
})();
