/* =========================================================
   設定画面
   ========================================================= */
function renderSettings() {
  const s = S.set;
  view.innerHTML = `
    <h1>設定</h1>
    <div class="card" style="margin-top:10px">
      <div class="set-row"><div><div class="t">計算メモの位置</div><div class="d">iPad を横向きにしたとき、メモを出す側。左利きなら「左」がおすすめ（メモの「⇆」でも切り替えられます）</div></div>
        <div class="seg" style="margin:0;flex:0 0 auto">${[
          ['left', '左'],
          ['right', '右'],
        ]
          .map(
            ([k, l]) =>
              `<button class="${(k === 'left') === !!s.padLeft ? 'on' : ''}" data-act="padsideSet" data-v="${k}" style="padding:7px 14px">${l}</button>`
          )
          .join('')}</div></div>
      <div class="set-row"><div><div class="t">指でも書く</div><div class="d">Apple Pencil を使うと、手のひらの誤タッチを防ぐため指では書けなくなります。指でも書きたいときはオン${s.penSeen ? '' : '（Apple Pencil を使うまでは指で書けます）'}</div></div>
        <label class="switch"><input type="checkbox" id="optFinger" ${s.finger ? 'checked' : ''}><span></span></label></div>
      <div class="set-row"><div><div class="t">金額も入力する</div><div class="d">オフにすると勘定科目だけで採点（スキマ時間向け）</div></div>
        <label class="switch"><input type="checkbox" id="optAmt" ${s.amount ? 'checked' : ''}><span></span></label></div>
      <div class="set-row" style="display:block"><div class="t">1日の目標</div><div class="d" style="margin-bottom:8px">ホームのリングが満タンになる問題数</div>
        <div class="seg" style="margin:0">${[5, 10, 20, 30].map(g => `<button class="${s.goal === g ? 'on' : ''}" data-act="goal" data-v="${g}">${g}問</button>`).join('')}</div></div>
      <div class="set-row"><div><div class="t">試験日</div><div class="d">ホームにカウントダウンを表示</div></div>
        <input type="date" id="optExam" value="${esc(s.exam)}"></div>
    </div>
    <div class="card">
      <h2>📺 ふくしままさゆき 講義動画</h2>
      <p class="sub" style="margin:0 0 10px">YouTubeの再生リストを開きます。単元ごとの動画は、解答後の画面や「成績」タブの「動画」ボタンから開けます。</p>
      <div class="yts">${YT_PLAYLISTS.map(p => `<a class="yt" href="${p.url}" target="_blank" rel="noopener">${YT_ICON}${esc(p.name)}</a>`).join('')}</div>
    </div>
    <div class="card">
      <h2>使い方</h2>
      <p class="label">仕訳（第1問・第4問）</p>
      <ol class="help">
        <li><b>サクッと5問</b>：苦手・未学習・復習どきの問題を自動で選びます。勘定科目を<b>タップ</b>すると選択中の欄に入ります</li>
        <li><b>○×スピード</b>：表示された仕訳が正しいか1タップで答えます</li>
        <li>3回連続で正解すると ⭐マスター。まちがえた問題は「まちがい復習」へ</li>
      </ol>
      <p class="label" style="margin-top:12px">本試験形式（第2〜5問）</p>
      <ol class="help">
        <li><b>📝 問題を解く</b>：Apple Pencil で問題用紙に計算を書き込み、解答欄に直接答えを書いて採点します。「⌨️ 入力」にすると数字を入力して自動採点</li>
        <li><b>⏱ 模擬試験</b>：90分・100点で第1〜5問を通しで解き、70点の合格ラインを判定。途中で閉じても再開できます</li>
        <li><b>📷 教科書・過去問</b>：問題・解答用紙・解答の写真を章ごとにまとめて取り込み、書き込んで解けます。問題番号は写真から自動で読み取り、番号を選ぶと問題・解答用紙・解答がそろって移動します（「🔖 番号」のチェック画面で、あやしい番号だけをまとめて直せます。直すたびに数字の形を覚えます）。○△×のスタンプで採点し、「次の×△」で解き直し</li>
      </ol>
      <p class="label" style="margin-top:12px">便利な機能</p>
      <ol class="help">
        <li><b>✏️ メモ</b>：出題中の右上ボタンで計算用紙を開閉。iPadを横向きにすると問題の横に並びます（左利きなら「⇆」で左側に）</li>
        <li><b>🧮 電卓</b>：メモの「電卓」タブ。結果は「→ 解答欄へ」で入力欄に入れられます</li>
        <li><b>🎯 予想得点</b>：成績タブで、いま受けたら何点か・どの大問を伸ばすべきかがわかります</li>
        <li>一度開けば、<b>インターネットがなくても</b>使えます（PDFの取り込みと動画を除く）</li>
      </ol>
      <button class="btn" style="margin-top:12px" data-act="basics">📖 仕訳のきほんを見る</button>
      <p class="sub" style="margin:10px 0 0">Safari の共有ボタン →「ホーム画面に追加」で、アプリのように起動できます。記録も消えにくくなります。</p>
    </div>
    <div class="card">
      <h2>学習記録のバックアップ</h2>
      <p class="sub" style="margin:0 0 10px">記録はこの端末のブラウザに保存されています。ブラウザのデータを消したり機種変更すると消えるため、ときどきバックアップをとっておくと安心です。</p>
      <button class="btn" data-act="export">バックアップ用の文字列を表示</button>
      <div id="exp"></div>
      <button class="btn" data-act="import">バックアップから復元</button>
      <div id="imp"></div>
    </div>
    <div class="card">
      <button class="btn danger" data-act="reset">学習記録をすべて消去</button>
    </div>
    <p class="note">簿記2級 トレーニング・仕訳${QS.length}問／本試験形式${EXAMS.length}題</p>`;
  document.getElementById('optFinger').onchange = e => {
    S.set.finger = e.target.checked;
    save();
    Object.values(INKS).forEach(k => k.syncTouch());
    toast(S.set.finger ? '指でも書けます' : 'Apple Pencil だけで書きます');
  };
  document.getElementById('optAmt').onchange = e => {
    S.set.amount = e.target.checked;
    save();
    toast(S.set.amount ? '金額も採点します' : '勘定科目のみで採点します');
  };
  document.getElementById('optExam').onchange = e => {
    S.set.exam = e.target.value;
    save();
    toast('試験日を保存しました');
  };
}
