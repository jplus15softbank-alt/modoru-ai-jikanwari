import { ArrowUpRight, MapPin } from 'lucide-react';
import {
  concepts,
  faq,
  menu,
  navLinks,
  PRICES_ARE_PLACEHOLDER,
  salon,
  stats,
  styleCategories,
  stylists,
} from './content';

function PhotoSlot({
  label,
  shape = 'square',
  dark = false,
}: {
  label: string;
  shape?: 'square' | 'portrait' | 'wide';
  dark?: boolean;
}) {
  return (
    <div
      className={`hp-media hp-media-${shape}${dark ? ' hp-media-dark' : ''}`}
    >
      <span className="hp-media-label">{label}</span>
    </div>
  );
}

function SectionHead({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="hp-section-head">
      <div className="hp-stack-xs">
        <p className="hp-eyebrow">{eyebrow}</p>
        <h2 className="hp-h-xl">{title}</h2>
      </div>
      {action ? (
        <a className="hp-caption hp-link-underline" href={action.href}>
          {action.label}
        </a>
      ) : null}
    </div>
  );
}

export default function HypePage() {
  return (
    <>
      <div className="hp-utility-bar">
        <div className="hp-shell hp-utility-row">
          <span className="hp-caption-sm">{salon.access}</span>
          <span className="hp-caption-sm hp-mute">|</span>
          <span className="hp-caption-sm">{salon.hours}</span>
          <span className="hp-caption-sm hp-mute">|</span>
          <span className="hp-caption-sm hp-mute">
            姉妹店 {salon.sisterSalons.join(' / ')}
          </span>
        </div>
      </div>

      <header className="hp-nav">
        <div className="hp-shell hp-nav-row">
          <a className="hp-wordmark" href="#top">
            {salon.shortName}
          </a>
          <nav className="hp-nav-links" aria-label="サイト内">
            {navLinks.map((link) => (
              <a className="hp-body-strong" href={link.href} key={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
          <a
            className="hp-btn hp-btn-primary hp-btn-sm"
            href={salon.bookingUrl}
            rel="noreferrer"
            target="_blank"
          >
            WEB予約
          </a>
        </div>
      </header>

      <main id="top">
        <section className="hp-hero">
          <div className="hp-shell hp-hero-inner hp-stack-xl">
            <p className="hp-eyebrow hp-stone">HIRAKATA / OSAKA</p>
            <h1 className="hp-display">
              MEN&apos;S
              <br />
              SALON
              <br />
              HYPE
            </h1>
            <p className="hp-display-jp">{salon.leadJa}</p>
            <p className="hp-body hp-hero-sub">{salon.description}</p>
            <div className="hp-hero-actions">
              <a
                className="hp-btn hp-btn-on-image"
                href={salon.bookingUrl}
                rel="noreferrer"
                target="_blank"
              >
                ご予約はこちら
                <ArrowUpRight size={18} strokeWidth={2} />
              </a>
              <a className="hp-btn hp-btn-secondary" href="#menu">
                メニューを見る
              </a>
            </div>
          </div>
        </section>

        <section aria-label="サロンの特徴">
          <div className="hp-shell">
            <div className="hp-stats">
              {stats.map((stat) => (
                <div className="hp-stat hp-stack-xs" key={stat.label}>
                  <p className="hp-stat-value">{stat.value}</p>
                  <p className="hp-body-strong">{stat.label}</p>
                  <p className="hp-caption hp-mute">{stat.note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="hp-section-lg" id="concept">
          <div className="hp-shell">
            <SectionHead eyebrow="Concept" title="なぜ、メンズ専門なのか。" />
            <div className="hp-split">
              <PhotoSlot label="Photo / 店内・施術カット" shape="portrait" />
              <div className="hp-stack-xl">
                {concepts.map((item) => (
                  <div className="hp-stack-sm" key={item.no}>
                    <p className="hp-eyebrow">{item.no}</p>
                    <h3 className="hp-h-lg">{item.title}</h3>
                    <p className="hp-body hp-mute">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="hp-section-lg" id="menu">
          <div className="hp-shell">
            <SectionHead
              eyebrow="Menu"
              title="メニュー・料金"
              action={{ href: salon.bookingUrl, label: '料金の詳細を見る' }}
            />
            <div className="hp-grid hp-grid-4">
              {menu.map((item) => (
                <article className="hp-card" key={item.name}>
                  <PhotoSlot label="Photo / スタイル" />
                  <h3 className="hp-body-strong">{item.name}</h3>
                  <p className="hp-caption hp-mute">{item.sub}</p>
                  <div className="hp-price">
                    <span className="hp-body-strong">{item.price}</span>
                    <span className="hp-caption hp-mute">{item.time}</span>
                  </div>
                  <div className="hp-inline-wrap">
                    {item.tags.map((tag) => (
                      <span className="hp-chip" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
            <p className="hp-caption hp-mute" style={{ marginTop: 24 }}>
              ※表示価格は税込です。髪の長さ・状態により変動する場合があります。
              {PRICES_ARE_PLACEHOLDER
                ? ' 現在の掲載金額は仮置きのため、最新の料金はご予約ページをご確認ください。'
                : ''}
            </p>
          </div>
        </section>

        <section className="hp-section-lg" id="style">
          <div className="hp-shell">
            <SectionHead
              eyebrow="Style"
              title="得意なスタイル"
              action={{ href: salon.bookingUrl, label: 'スタイル一覧' }}
            />
          </div>
          <div className="hp-shell">
            <div className="hp-rail">
              {styleCategories.map((style) => (
                <article className="hp-card" key={style.label}>
                  <div className="hp-media hp-media-portrait">
                    <span className="hp-media-label">Photo</span>
                    <span className="hp-media-cta hp-btn hp-btn-on-image hp-btn-sm">
                      {style.label}
                    </span>
                  </div>
                  <p className="hp-caption hp-mute">{style.note}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="hp-section-lg" id="stylist">
          <div className="hp-shell">
            <SectionHead
              eyebrow="Stylist"
              title="スタイリスト"
              action={{ href: salon.stylistListUrl, label: '指名予約はこちら' }}
            />
            <div className="hp-grid hp-grid-3">
              {stylists.map((stylist) => (
                <article className="hp-card" key={stylist.name}>
                  <PhotoSlot label="Photo / スタイリスト" shape="portrait" />
                  <div className="hp-inline-wrap">
                    <span className="hp-chip">{stylist.title}</span>
                    {stylist.badge ? (
                      <span className="hp-chip hp-chip-active">
                        {stylist.badge}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="hp-h-lg">{stylist.name}</h3>
                  <p className="hp-eyebrow">{stylist.reading}</p>
                  <p className="hp-body hp-mute">{stylist.comment}</p>
                  <p className="hp-caption hp-mute">
                    得意 / {stylist.specialties.join('・')}
                  </p>
                  <a
                    className="hp-caption hp-link-underline"
                    href={stylist.url ?? salon.stylistListUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    このスタイリストを指名する
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="hp-section-lg" id="access">
          <div className="hp-shell">
            <SectionHead eyebrow="Access" title="サロン情報" />
            <div className="hp-split">
              <div>
                <dl style={{ margin: 0 }}>
                  {[
                    ['住所', salon.address],
                    ['アクセス', salon.access],
                    ['営業時間', salon.hours],
                    ['定休日', salon.closed],
                    ['席数', salon.seats],
                    ['お支払い', salon.payment],
                    ['駐車場', salon.parking],
                    ['喫煙', salon.smoking],
                  ].map(([term, value]) => (
                    <div className="hp-row" key={term}>
                      <dt className="hp-caption hp-row-term">{term}</dt>
                      <dd
                        className="hp-body-strong"
                        style={{ margin: 0, textAlign: 'right' }}
                      >
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="hp-hero-actions" style={{ marginTop: 24 }}>
                  <a
                    className="hp-btn hp-btn-primary"
                    href={salon.bookingUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    WEB予約
                  </a>
                  <a
                    className="hp-btn hp-btn-secondary"
                    href={salon.mapUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <MapPin size={18} strokeWidth={2} />
                    地図を開く
                  </a>
                </div>
              </div>
              <PhotoSlot label="Photo / 外観・ビル入口" shape="wide" />
            </div>
          </div>
        </section>

        <section className="hp-section-lg">
          <div className="hp-shell">
            <SectionHead eyebrow="FAQ" title="よくあるご質問" />
            <div>
              {faq.map((item) => (
                <div
                  className="hp-row"
                  key={item.q}
                  style={{ alignItems: 'flex-start' }}
                >
                  <p className="hp-h-md" style={{ flex: '0 0 16rem' }}>
                    {item.q}
                  </p>
                  <p className="hp-body hp-mute" style={{ flex: 1 }}>
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="hp-footer">
        <div className="hp-shell hp-section">
          <div className="hp-footer-cols">
            <div className="hp-stack-md">
              <p className="hp-wordmark" style={{ color: 'var(--hp-ink)' }}>
                {salon.shortName}
              </p>
              <p className="hp-caption">{salon.name}</p>
              <p className="hp-caption hp-mute">{salon.kana}</p>
            </div>
            <div className="hp-stack-md">
              <p className="hp-caption" style={{ color: 'var(--hp-ink)' }}>
                MENU
              </p>
              <ul className="hp-footer-links">
                {navLinks.map((link) => (
                  <li key={link.href}>
                    <a className="hp-caption" href={link.href}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="hp-stack-md">
              <p className="hp-caption" style={{ color: 'var(--hp-ink)' }}>
                SALON
              </p>
              <p className="hp-caption">{salon.address}</p>
              <p className="hp-caption">{salon.hours}</p>
              <p className="hp-caption">定休日 {salon.closed}</p>
            </div>
            <div className="hp-stack-md">
              <p className="hp-caption" style={{ color: 'var(--hp-ink)' }}>
                FOLLOW
              </p>
              <a
                className="hp-caption hp-link-underline"
                href={salon.instagramUrl}
                rel="noreferrer"
                target="_blank"
              >
                Instagram {salon.instagramHandle}
              </a>
              <a
                className="hp-caption hp-link-underline"
                href={salon.bookingUrl}
                rel="noreferrer"
                target="_blank"
              >
                ホットペッパービューティー
              </a>
            </div>
          </div>
          <p className="hp-utility hp-stone" style={{ marginTop: 30 }}>
            © {new Date().getFullYear()} {salon.name}. ALL RIGHTS RESERVED.
          </p>
        </div>
      </footer>

      <div className="hp-dock-spacer" />
      <div className="hp-dock">
        <a
          className="hp-btn hp-btn-primary"
          href={salon.bookingUrl}
          rel="noreferrer"
          style={{ width: '100%' }}
          target="_blank"
        >
          WEB予約する
          <ArrowUpRight size={18} strokeWidth={2} />
        </a>
      </div>
    </>
  );
}
