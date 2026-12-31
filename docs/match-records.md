# 対戦記録の自動集計（れっつごーPT東京）

対戦が終わると、各クライアントが自分の分（自分のデッキリスト・自分の
サイドボード変更・公開イベントのゲームログ）をリレーサーバーへ送る。
サーバーはマッチIDで両者の報告を突き合わせ、1件のマッチ記録に統合して
PostgreSQL（`match_reports` テーブル）に保存する。相手の手札・
ライブラリー順などの非公開情報は送らない。Bot戦は `is_bot` フラグ付きで
記録され、Bot側デッキリストも含む（自分で選んだデッキのため）。

BO3は1ゲーム終わるたびとサイドボードを決めるたびに送信し、同じマッチの行を更新する。
決着前に抜けたマッチも、そこまでの分が残る（マッチ勝者は空欄）。
1ゲーム対戦とBot戦はゲーム終了時に送信する。

## スプレッドシートへの自動記録（推奨）

Google Apps Script の Web アプリを Webhook 受け口にする。

1. 記録用スプレッドシートを作り、拡張機能 → Apps Script を開く。
2. 下のコードを貼り、`SECRET` を合言葉に変える。
3. デプロイ → ウェブアプリ（実行ユーザー: 自分、アクセス: 全員）。
4. 発行された URL を Northflank のリレー（mtg-relay）の環境変数に設定する。
   - `MATCH_SHEET_WEBHOOK_URL` = ウェブアプリURL
   - `MATCH_SHEET_SECRET` = 上の合言葉
5. リレーを再起動する。以後、対戦終了のたびに1行追記・更新される
   （同じマッチIDの行は上書きされるので、両者の報告が揃った時点で
   デッキリスト・サイドボードが両方入る）。

```javascript
const SECRET = "change-me";
const HEADERS = ["対戦日時","プレイヤー1","デッキ1","プレイヤー2","デッキ2",
  "スコア","マッチ勝者","Bot戦","各ゲーム勝者","先手","サイドボード1",
  "サイドボード2","デッキリスト1","デッキリスト2","ゲームログJSON","マッチID",
  "リプレイ1","リプレイ2"];

function sideboardSummary(record, player) {
  return (record.sideboarding || [])
    .filter((e) => e.player === player)
    .map((e) => {
      const changes = [
        ...(e.cards_in || []).map((c) => `+${c.count} ${c.name}`),
        ...(e.cards_out || []).map((c) => `-${c.count} ${c.name}`),
      ];
      return `G${e.after_game}後: ${changes.length ? changes.join(", ") : "変更なし"}`;
    })
    .join(" / ");
}

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  if (body.secret !== SECRET) return ContentService.createTextOutput("ng");
  const r = body.record;
  const p = r.players || [];
  const games = r.games || [];
  const score = (r.score || []).map((s) => `${s.username} ${s.wins}`).join(" - ");
  const row = [
    r.played_at || "", p[0]?.name || "", p[0]?.deck_name || "",
    p[1]?.name || "", p[1]?.deck_name || "", score, r.winner || "",
    r.is_bot ? "Bot" : "",
    games.map((g) => g.winner || "引き分け").join(", "),
    games.map((g) => g.first_player || "").join(", "),
    sideboardSummary(r, p[0]?.name), sideboardSummary(r, p[1]?.name),
    p[0]?.decklist || "", p[1]?.decklist || "",
    JSON.stringify(r.log || {}), r.match_key || "",
    p[0]?.replay_url || "", p[1]?.replay_url || "",
  ];
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getRange(1, HEADERS.length).getValue() !== HEADERS[HEADERS.length - 1]) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  const ids = sheet.getRange(1, 16, sheet.getLastRow(), 1).getValues().flat();
  const existing = ids.indexOf(r.match_key);
  if (existing >= 0) {
    sheet.getRange(existing + 1, 1, 1, HEADERS.length).setValues([row]);
  } else {
    sheet.appendRow(row);
  }
  return ContentService.createTextOutput("ok");
}
```

## APIで取得する（Webhookなしでも使える）

- `GET /api/match-records` … 統合済み記録のJSON
- `GET /api/match-records?format=tsv` … スプレッドシート貼り付け用TSV

認証は合言葉。リレーの環境変数 `MATCH_EXPORT_TOKEN` を設定すると、
`?token=<合言葉>` か `Authorization: Bearer <合言葉>` が必要になる。
合言葉が無い場合はニックネームアカウントのログイン（Bearerトークン）が必要で、
自分が報告した対戦の記録だけが返る。

スプレッドシートのセルに
`=IMPORTDATA("https://relay--mtg-relay--yv2sxwfhqsgm.code.run/api/match-records?format=tsv&token=<合言葉>")`
と書けば、定期的に自動で取り込まれる（デッキリストやログのセル内改行は
TSVでは保持されるが、表示は折り返し設定が必要）。

## リプレイ

2人対戦のマッチが決着すると、各クライアントが自分の視点のリプレイを保存し、
そのURLを報告に付ける（列「リプレイ1」「リプレイ2」はプレイヤー1・2の視点）。
URLを開いた人には、その視点のプレイヤーの手札が見える。対戦中に手札が漏れない
よう、マッチが決着するまで付けない。Bot戦には付けない。

## 注意

- ゲームログは5万文字（スプレッドシートの1セルの上限）に収まるよう、長い対戦では
  判断履歴を省き、それでも長ければ古い出来事から省いて送る。
- テスト版のひとり用対戦は送信しない。
- 個別デッキリスト・個別ログは参加者同士の合意が前提。身内以外に
  公開URLを広める場合は、送信自体を止めるか合言葉を厳重にすること。
- マッチ投了はその時点のスコアのまま、相手のマッチ勝利として記録される。
- Botのサイドボード変更は記録されない（Bot側の報告がないため）。
