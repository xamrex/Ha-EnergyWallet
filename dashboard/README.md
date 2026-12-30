# Energy Wallet – dashboard card

`custom:energy-wallet-dashboard-card` is a full-screen overview of the wallet: deposit balance and
blocks, costs and revenue per period, this month's invoice, the last 12 invoices, daily trends,
monthly deposit history and the G12 tariff. It has no dependencies (all charts are plain SVG).

## Installation

1. Copy `energy-wallet-dashboard-card.js` to `/config/www/` (for example
   `/config/www/community/statystyki/EnergyWallet.js`).
2. In *Settings → Dashboards → Resources* add it as a **JavaScript module**:
   `/local/community/statystyki/EnergyWallet.js?v=1`.
   After every update of the file, change the `?v=` number so the browser drops its cached copy,
   then reload the page with Ctrl+Shift+R.
3. Add the card, preferably in a *panel* or *sections* view:

```yaml
type: custom:energy-wallet-dashboard-card
period: month          # initial tab: today | month | year | total
history_days: 30       # days in the trend charts (0 = hide them)
# invoice_history:     # monthly invoice sensors with long-term statistics
#   - sensor.invoice_without_correction
#   - sensor.invoice_with_deposit
```

## Data sources

* Current values come from the `energy_wallet` sensors, resolved through the entity registry
  (`translation_key`), with the default Polish entity IDs as a fallback.
* The **Recent days** and **Deposit balance over time** charts read daily recorder
  **long-term statistics** (`recorder/statistics_during_period`, `period: day`), not the raw
  state history. That history is purged after `purge_keep_days`, so with the default recorder
  settings it would show only the last 10 days. Statistics are kept indefinitely.
* The **Last 12 invoices** chart reads monthly long-term statistics of the invoice sensors.
