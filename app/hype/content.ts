/*
 * MEN'S salon HYPE 枚方 — サイト掲載内容
 *
 * ⚠ 出典と未確認項目
 * ホットペッパービューティーのサロンページ（beauty.hotpepper.jp）は
 * この作業環境のネットワークポリシーで直接取得できなかったため、
 * 以下は公開検索結果から確認できた範囲の情報で構成しています。
 *
 * 確認済み: 店名 / 住所 / アクセス / 営業時間 / 定休日 / 席数 / 支払い方法 /
 *           取り扱いメニューの種類 / スタイリスト名と得意分野 / 姉妹店
 * 要確認  : 電話番号（未掲載）/ 各メニューの正確な料金 /
 *           口コミ評価と件数（掲載時点の値）/ スタイリストの詳細プロフィール /
 *           写真素材（現在はプレースホルダー枠）
 *
 * 料金を確定したら PRICES_ARE_PLACEHOLDER を false にしてください。
 * 画面上の「料金は仮置き」注記が消えます。
 */

export const PRICES_ARE_PLACEHOLDER = true;

export const salon = {
  name: "MEN'S salon HYPE 枚方",
  shortName: 'HYPE',
  kana: 'ハイプ ひらかた',
  tagline: 'MEN’S HAIR, DONE RIGHT.',
  leadJa: 'メンズ専門だから、似合うが早い。',
  description:
    '枚方市駅から徒歩1分のメンズ専門サロン。関西の有名メンズサロン出身のスタイリストが、骨格とクセを読み取って「自分で再現できる」スタイルに仕上げます。',
  address: '大阪府枚方市新町1丁目8-5 枚方駅前吉泉ビル703',
  access: '京阪本線・JR / 枚方市駅より徒歩1分',
  hours: '9:00 - 21:00',
  closed: '毎週月曜 ＋ 平日不定休4日',
  seats: '7席',
  payment: '現金',
  smoking: '全席禁煙',
  parking: '専用駐車場なし / 近隣コインパーキングをご利用ください',
  bookingUrl: 'https://beauty.hotpepper.jp/slnH000795857/',
  stylistListUrl: 'https://beauty.hotpepper.jp/slnH000795857/stylist/',
  mapUrl: 'https://map.yahoo.co.jp/v3/place/tRuwzFwxnx6',
  instagramUrl: 'https://www.instagram.com/hype_mens_official/',
  instagramHandle: '@hype_mens_official',
  sisterSalons: ['布施', '神戸三宮', '枚方'],
} as const;

/* 口コミ評価はホットペッパービューティー掲載時点の参考値です（要確認）。 */
export const stats = [
  { value: '10,000+', label: '年間ご来店数', note: 'メンズ専門の施術実績' },
  { value: '4.86', label: '口コミ評価', note: '230件 / 掲載時点' },
  { value: '1min', label: '枚方市駅から', note: '駅前吉泉ビル703' },
  { value: '9-21', label: '営業時間', note: '仕事終わりでも間に合う' },
] as const;

export const concepts = [
  {
    no: '01',
    title: 'メンズ専門のプロ集団',
    body: 'スタイリストは全員が関西の有名メンズサロン出身。メンズヘアだけを積み上げてきた経験から、流行と骨格の折り合いを最短で見つけます。',
  },
  {
    no: '02',
    title: '扱いやすさとデザインの両立',
    body: '写真で映えるだけのスタイルは作りません。朝のドライヤー1本で決まる形に戻るよう、乾かし方まで含めて設計します。',
  },
  {
    no: '03',
    title: 'クセも硬さも、味方にする',
    body: '曲がる縮毛矯正やダメージレスパーマなど、髪質を殺さない薬剤設計。まっすぐにするのではなく、狙った方向に流れる髪へ。',
  },
] as const;

export type MenuItem = {
  name: string;
  sub: string;
  price: string;
  time: string;
  tags: readonly string[];
};

/* ⚠ price は仮置きです。確定料金に差し替えてください。 */
export const menu: readonly MenuItem[] = [
  {
    name: 'メンズカット',
    sub: 'シャンプー・ブロー込み',
    price: '¥5,500',
    time: '約60分',
    tags: ['骨格補正', '再現性'],
  },
  {
    name: 'デザインパーマ',
    sub: 'ツイストスパイラル / 波巻き',
    price: '¥13,200',
    time: '約120分',
    tags: ['カット込み', 'ダメージレス'],
  },
  {
    name: '曲がる縮毛矯正',
    sub: '直毛にしない、動く縮毛矯正',
    price: '¥16,500',
    time: '約150分',
    tags: ['カット込み', 'クセ活かし'],
  },
  {
    name: '眉ワックス',
    sub: '顔まわりの印象を整える',
    price: '¥2,200',
    time: '約20分',
    tags: ['単品可', '同時施術可'],
  },
] as const;

export type Stylist = {
  name: string;
  reading: string;
  title: string;
  badge?: string;
  specialties: readonly string[];
  comment: string;
  url?: string;
};

export const stylists: readonly Stylist[] = [
  {
    name: '平山',
    reading: 'HIRAYAMA',
    title: 'スタイリスト',
    badge: 'メンズ指名 No.1',
    specialties: ['骨格補正カット', 'ツイストスパイラル', '波巻きパーマ'],
    comment:
      '月に約170名を担当。骨格の出っ張りとへこみを見てから切るので、伸びてきても崩れにくい形になります。「どうなりたいか」が曖昧でも大丈夫です。',
  },
  {
    name: '渡辺 コウキ',
    reading: 'KOUKI WATANABE',
    title: 'スタイリスト',
    badge: 'パーマ・縮毛 指名 No.1',
    specialties: ['ダメージレスパーマ', '曲がる縮毛矯正', 'メンズカット'],
    comment:
      'パーマと縮毛矯正が得意分野です。髪質と履歴に合わせて薬剤を組み替えるので、硬い髪・太い髪でも狙った動きが出せます。',
    url: 'https://beauty.hotpepper.jp/slnH000795857/stylist/T001085430/',
  },
  {
    name: '吉田 健吏',
    reading: 'KENRI YOSHIDA',
    title: 'スタイリスト',
    specialties: ['メンズカット', 'パーマ', '曲がる縮毛矯正', '眉ワックス'],
    comment:
      '仕上げはドライヤーのみ。ワックスで固めなくても形になる状態を目指して、カットの段階から量と長さを決めています。',
  },
] as const;

export const styleCategories = [
  { label: 'マッシュ', note: '定番を今の形に' },
  { label: 'ツイストスパイラル', note: '毛束感を出す' },
  { label: 'センターパート', note: '前髪の流れで決める' },
  { label: 'ショートレイヤー', note: '軽さと清潔感' },
  { label: 'ビジネス', note: '崩れない一日' },
  { label: '眉デザイン', note: '顔の印象を整える' },
] as const;

export const faq = [
  {
    q: '初めてでも似合う髪型が分かりますか？',
    a: 'カウンセリングで普段のセット時間・仕事や学校の雰囲気・伸びてきた時の許容範囲までうかがってから決めます。写真がなくても大丈夫です。',
  },
  {
    q: '予約なしでも入れますか？',
    a: 'ご予約優先です。当日でも空きがあればご案内できますので、ご予約ページからご確認ください。',
  },
  {
    q: '学生でも通えますか？',
    a: '枚方市駅から徒歩1分、21時まで営業しています。学校帰りや部活終わりのご来店も多いサロンです。',
  },
  {
    q: '支払い方法は？',
    a: '現金でのお支払いをお願いしています。',
  },
] as const;

export const navLinks = [
  { href: '#concept', label: 'CONCEPT' },
  { href: '#menu', label: 'MENU' },
  { href: '#style', label: 'STYLE' },
  { href: '#stylist', label: 'STYLIST' },
  { href: '#access', label: 'ACCESS' },
] as const;
