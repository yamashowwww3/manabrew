export const MATCH_TEXT = {
  bestOfThree: "BO3（2本先取）",
  bestOfThreeHint: "2人対戦のみ。ゲーム間にサイドボード交換ができます。",
  singleGame: "1ゲーム",
  matchScore: "マッチスコア",
  gameNumber: (gameNumber: number) => `Game ${gameNumber}`,
  matchWinner: (name: string) => `${name} のマッチ勝利`,
  sideboardTitle: "サイドボーディング",
  mainDeck: "メインデッキ",
  sideboard: "サイドボード",
  cardsIn: "イン",
  cardsOut: "アウト",
  noChanges: "交換なし",
  confirmSideboard: "この構成で次へ",
  keepDeck: "交換せず次へ",
  cancel: "キャンセル",
  moveHint: "カードをクリックすると1枚移動します。",
  invalidMultiset: "登録デッキ（メイン＋サイド）と枚数が一致していません。",
  mainTooSmall: (min: number) => `メインデッキは${min}枚以上必要です。`,
  sideboardTooLarge: (max: number) => `サイドボードは${max}枚以下にしてください。`,
} as const;

export const DECK_SHELF_TEXT = {
  firstDeck: "最初のデッキを作りましょう。",
  firstDeckHint: "一から構築するか、デッキリストをインポートできます。",
} as const;

export const ACCOUNT_TEXT = {
  title: "アカウント",
  description:
    "ニックネームと暗証番号だけで登録できます（メール不要）。ログインすると、保存したデッキがサーバーにも保存され、別の端末でも使えます。",
  login: "ログイン",
  register: "新規登録",
  logout: "ログアウト",
  nickname: "ニックネーム",
  nicknamePlaceholder: "例: やましょう",
  pin: "暗証番号",
  pinPlaceholder: "暗証番号（4文字以上）",
  pinWarning:
    "暗証番号を忘れると、アカウントには戻れません。メール登録がないため、再発行もできません。忘れないよう保管してください。",
  loggedInAs: (nickname: string) => `${nickname} としてログイン中`,
  signedIn: "ログイン中",
  guest: "ゲストとしてプレイ中",
  decksSynced: "デッキ保存はサーバーにも同期されます。",
  refreshDecks: "サーバーデッキを再読み込み",
  refreshing: "読み込み中…",
  submitting: "送信中…",
  nicknameRequired: "ニックネームを入力してください。",
  pinRequired: "暗証番号を入力してください。",
  pinTooShort: "暗証番号は4文字以上にしてください。",
  nicknameTaken: "そのニックネームはすでに使われています。別の名前にしてください。",
  invalidCredentials: "ニックネームまたは暗証番号が違います。",
  networkError:
    "サーバーに接続できませんでした。ローカルのデッキはそのまま使えます。時間をおいて再度お試しください。",
  syncError: "サーバーとのデッキ同期に失敗しました。ローカルのデッキは保持されています。",
  loginDone: (nickname: string) => `${nickname} としてログインしました。`,
  registerDone: (nickname: string) => `${nickname} を登録しました。`,
} as const;
