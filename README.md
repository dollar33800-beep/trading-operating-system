# Trading Operating System

Zarvex Core: paper-trading dashboard with live Binance charts, AI signal engine, order book, paper portfolio and an AI Auto Trader.

- One static page (`index.html`), runs in the browser, data straight from Binance.
- Your data is saved in your own Supabase account (login + row level security) and in your browser.
- Paper trading only. No real orders. Not financial advice.

Live site: https://dollar33800-beep.github.io/trading-operating-system/

## Accounts
The site opens with a Login / Register page. Every user gets a private account (Supabase Auth). Name, mobile and email go to `zarvex_profiles`; the paper account, positions, trades and Auto Trader records go to `zarvex_state`. Row level security means a user can only ever read or write their own rows. Signing out clears the data from that device.
