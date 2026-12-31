/* =========================================================
   分野（カテゴリ）と、講義動画（ふくしままさゆきさんのYouTube）へのリンク
   ========================================================= */
const CATS = [
  {id:'shohin',  grp:'商業', name:'商品売買・収益', yt:['商品売買 売上原価対立法']},
  {id:'tegata',  grp:'商業', name:'手形・電子記録債権', yt:['手形 電子記録債権']},
  {id:'yuka',    grp:'商業', name:'有価証券', yt:['有価証券']},
  {id:'kotei',   grp:'商業', name:'固定資産・リース', yt:['固定資産','リース取引']},
  {id:'hikiate', grp:'商業', name:'引当金', yt:['引当金']},
  {id:'gaika',   grp:'商業', name:'外貨建取引', yt:['外貨換算 外貨建取引']},
  {id:'zei',     grp:'商業', name:'税金・税効果', yt:['法人税 消費税','税効果会計']},
  {id:'junshi',  grp:'商業', name:'純資産・合併', yt:['株式の発行 剰余金の配当','合併']},
  {id:'honshi',  grp:'商業', name:'本支店・その他', yt:['本支店会計']},
  {id:'renketsu',grp:'商業', name:'連結会計', yt:['連結会計']},
  {id:'zairyo',  grp:'工業', name:'材料費', yt:['工業簿記 材料費']},
  {id:'romu',    grp:'工業', name:'労務費', yt:['工業簿記 労務費']},
  {id:'keihi',   grp:'工業', name:'経費・製造間接費', yt:['工業簿記 経費 製造間接費']},
  {id:'seihin',  grp:'工業', name:'製品・標準原価・差異', yt:['標準原価計算','原価差異']},
  {id:'kojo',    grp:'工業', name:'本社工場会計', yt:['本社工場会計']},
];

/* =========================================================
   ふくしままさゆきさんのYouTube講義へのリンク
   yt のキーワードで「ふくしままさゆき 簿記2級 ＋ キーワード」を検索します
   ========================================================= */
const YT_PLAYLISTS = [
  {name:'簿記2級 商業簿記（連結会計以外）', url:'https://www.youtube.com/playlist?list=PLJr7GuMySVGKZQqoE3cUiPnTZ5IAxXGjP'},
  {name:'簿記2級 工業簿記（全35回）',       url:'https://www.youtube.com/playlist?list=PLJr7GuMySVGIIt7yWt2GNWqw0dBHOWim5'},
];
const ytUrl = kw => 'https://www.youtube.com/results?search_query=' + encodeURIComponent('ふくしままさゆき 簿記2級 ' + kw);
