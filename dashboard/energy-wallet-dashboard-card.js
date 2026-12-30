/* Energy Wallet dashboard card: full overview of costs, revenue, the net-billing deposit and
 * tariff prices, with dependency-free SVG charts. Best used in a "panel" or "sections" view.
 *
 *   type: custom:energy-wallet-dashboard-card
 *   # title: Portfel energii
 *   # period: month          # today | month | year | total  (initial tab)
 *   # history_days: 30       # days shown in the trend charts, read from recorder long-term
 *   #                        #   statistics, so not limited by purge_keep_days (0 = off)
 *   # invoice_history:       # monthly invoice sensors with long-term statistics (default:
 *   #   - sensor.a_no_corr     #   the integration's own invoice sensors)
 *   #   - sensor.b_with_depo
 *   # entry_id: ...          # only when you have several wallets
 *   # entities:              # optional overrides, keyed by the sensor's translation_key
 *   #   deposit_actual_balance: sensor.my_deposit
 */

const DASH_VERSION = "0.3.1";

/* translation_key -> default (Polish) entity_id slug, used when the entity registry is not
 * available to the frontend. */
const SLUGS = {
  buy_price: "aktualna_cena_zakupu",
  sell_price: "aktualna_cena_sprzedazy",
  balance_today: "bilans_dzis",
  balance_month: "bilans_w_tym_miesiacu",
  balance_year: "bilans_w_tym_roku",
  purchase_cost_today: "koszt_zakupu_dzis",
  purchase_cost_month: "koszt_zakupu_w_tym_miesiacu",
  purchase_cost_year: "koszt_zakupu_w_tym_roku",
  purchase_cost_total: "koszt_zakupu_lacznie",
  purchase_cost_today_with_deposit: "koszt_zakupu_dzis_z_depozytem",
  purchase_cost_month_with_deposit: "koszt_zakupu_w_tym_miesiacu_z_depozytem",
  purchase_cost_year_with_deposit: "koszt_zakupu_w_tym_roku_z_depozytem",
  purchase_cost_total_with_deposit: "koszt_zakupu_lacznie_z_depozytem",
  sale_revenue_today: "przychod_ze_sprzedazy_dzis",
  sale_revenue_month: "przychod_ze_sprzedazy_w_tym_miesiacu",
  sale_revenue_year: "przychod_ze_sprzedazy_w_tym_roku",
  sale_revenue_total: "przychod_ze_sprzedazy_lacznie",
  deposit_used_today: "wykorzystano_z_depozytu_dzis",
  deposit_used_month: "wykorzystano_z_depozytu_w_tym_miesiacu",
  deposit_used_year: "wykorzystano_z_depozytu_w_tym_roku",
  deposit_used_total: "wykorzystano_z_depozytu_lacznie",
  deposit_actual_balance: "rzeczywisty_stan_depozytu",
  deposit_blocks: "bloki_depozytu",
  deposit_oldest_block: "najstarszy_blok_depozytu",
  deposit_expiring_soon: "depozyt_wygasajacy_wkrotce",
  deposit_kwh_remaining_day: "ile_kwh_zostalo_w_depozycie_dzien",
  deposit_kwh_remaining_night: "ile_kwh_zostalo_w_depozycie_noc",
  invoice_no_correction: "faktura_w_tym_miesiacu_bez_korekty",
  invoice_with_deposit: "faktura_w_tym_miesiacu_z_depozytem",
  g12_distribution_day: "g12_koszt_dystrybucji_dzienna",
  g12_distribution_night: "g12_koszt_dystrybucji_nocna",
  g12_distribution_fixed: "g12_koszt_dystrybucji_staly",
  g12_sale_day: "g12_koszt_sprzedazy_dzienna",
  g12_sale_night: "g12_koszt_sprzedazy_nocna",
  g12_sale_fixed: "g12_koszt_sprzedazy_staly",
};

const DASH_I18N = {
  pl: {
    title: "Portfel energii",
    today: "Dziś", month: "Miesiąc", year: "Rok", total: "Łącznie",
    depositBalance: "Stan depozytu",
    kwhDay: "kWh w strefie dziennej", kwhNight: "kWh w strefie nocnej",
    oldestBlock: "Najstarszy blok", expires: "wygasa", days: "dni",
    expiringSoon: "Wygasa wkrótce", forfeited: "Przepadło dotychczas",
    buyNow: "Zakup teraz", sellNow: "Sprzedaż teraz", perKwh: "zł/kWh",
    cost: "Koszt zakupu", paid: "Do zapłaty", covered: "Pokryte z depozytu",
    revenue: "Przychód ze sprzedaży", balance: "Bilans", energy: "energia",
    coverage: "pokrycia depozytem",
    blocks: "Bloki depozytu", initial: "Pierwotnie", remaining: "Pozostało", status: "Status",
    statuses: { aktywny: "aktywny", wygasa_wkrotce: "wygasa wkrótce", wykorzystany: "wykorzystany", przepadl: "przepadł" },
    history: "Historia miesięczna", export: "Eksport (wpłata)", draw: "Pobór (wypłata)", net: "Zmiana netto",
    uncovered: "Niepokryte", allocation: "Z bloków",
    trend: "Ostatnie dni", trendBalance: "Stan depozytu w czasie",
    noHistory: "Brak danych historycznych w recorderze.", loading: "Wczytywanie historii…",
    invoices: "Ostatnie 12 faktur", sum: "Suma", avg: "Średnio / mies.", saved: "Zaoszczędzone",
    invoice: "Faktura w tym miesiącu", noCorrection: "Bez korekty", withDeposit: "Z depozytem",
    fixedFee: "Opłaty stałe", purchase: "Zakup energii", correction: "Korekta z depozytu",
    savings: "oszczędność", peak: "strefa dzienna", offpeak: "strefa nocna",
    tariff: "Taryfa G12", day: "Dzień", night: "Noc", distribution: "Dystrybucja", saleComp: "Energia",
    fixedMonthly: "Stałe / mies.", depoNote: "Depozyt rozlicza tylko składnik „Energia”.",
    noEntities: "Nie znaleziono sensorów Energy Wallet. Najpierw dodaj integrację.",
  },
  en: {
    title: "Energy wallet",
    today: "Today", month: "Month", year: "Year", total: "Total",
    depositBalance: "Deposit balance",
    kwhDay: "kWh at day rate", kwhNight: "kWh at night rate",
    oldestBlock: "Oldest block", expires: "expires", days: "days",
    expiringSoon: "Expiring soon", forfeited: "Forfeited so far",
    buyNow: "Buy now", sellNow: "Sell now", perKwh: "PLN/kWh",
    cost: "Purchase cost", paid: "To pay", covered: "Covered by deposit",
    revenue: "Sale revenue", balance: "Balance", energy: "energy",
    coverage: "covered by deposit",
    blocks: "Deposit blocks", initial: "Initial", remaining: "Remaining", status: "Status",
    statuses: { aktywny: "active", wygasa_wkrotce: "expiring soon", wykorzystany: "used up", przepadl: "forfeited" },
    history: "Monthly history", export: "Export (credit)", draw: "Draw (debit)", net: "Net change",
    uncovered: "Uncovered", allocation: "From blocks",
    trend: "Recent days", trendBalance: "Deposit balance over time",
    noHistory: "No recorder history available.", loading: "Loading history…",
    invoices: "Last 12 invoices", sum: "Total", avg: "Average / month", saved: "Saved",
    invoice: "Invoice this month", noCorrection: "Without correction", withDeposit: "With deposit",
    fixedFee: "Fixed fees", purchase: "Energy purchase", correction: "Deposit correction",
    savings: "saved", peak: "day zone", offpeak: "night zone",
    tariff: "G12 tariff", day: "Day", night: "Night", distribution: "Distribution", saleComp: "Energy",
    fixedMonthly: "Fixed / month", depoNote: "The deposit only covers the “Energy” component.",
    noEntities: "No Energy Wallet sensors found. Add the integration first.",
  },
};

const DASH_PERIODS = ["today", "month", "year", "total"];
const HISTORY_REFRESH_MS = 30 * 60 * 1000;
/* Sensors behind the two daily trend charts. */
const TREND_KEYS = ["purchase_cost_today", "sale_revenue_today", "deposit_used_today", "deposit_actual_balance"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* Local calendar day as "YYYY-MM-DD". */
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* "Nice" axis ticks covering [min, max]. */
function niceTicks(min, max, count = 4) {
  if (!(max > min)) max = min + 1;
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const err = raw / mag;
  const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
  const out = [];
  for (let v = Math.floor(min / step) * step; v <= Math.ceil(max / step) * step + step / 2; v += step) {
    out.push(Math.round(v * 1e9) / 1e9);
  }
  return out;
}

const lin = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);

class EnergyWalletDashboardCard extends HTMLElement {
  static getStubConfig() {
    return { period: "month", history_days: 30 };
  }

  setConfig(config) {
    this._config = { period: "month", history_days: 30, ...config };
    this._period = DASH_PERIODS.includes(this._config.period) ? this._config.period : "month";
    this._historyDays = Math.max(0, Math.min(365, Number(this._config.history_days ?? 30) || 0));
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._ids = null;
    this._lastSignature = null;
    this._render();
  }

  set hass(hass) {
    const registryChanged = !this._hass || hass.entities !== this._hass.entities;
    this._hass = hass;
    if (registryChanged) this._ids = null;
    this._maybeLoadHistory();
    this._maybeLoadInvoices();
    const signature = this._signature();
    if (signature !== this._lastSignature) {
      this._lastSignature = signature;
      this._render();
    }
  }

  getCardSize() { return 20; }

  getGridOptions() { return { columns: "full", rows: "auto" }; }

  connectedCallback() {
    if (!this._resizeObserver) {
      this._resizeObserver = new ResizeObserver(() => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => this._drawCharts(), 80);
      });
    }
    this._resizeObserver.observe(this);
  }

  disconnectedCallback() {
    this._resizeObserver?.disconnect();
  }

  /* ---------- data access ---------- */

  _t(key) {
    const lang = (this._hass && (this._hass.locale?.language || this._hass.language)) || "en";
    return (DASH_I18N[lang.split("-")[0]] || DASH_I18N.en)[key];
  }

  _lang() { return this._hass?.locale?.language || this._hass?.language || "pl"; }

  _resolve() {
    if (this._ids) return this._ids;
    const map = {};
    const hass = this._hass;
    if (!hass) return map;
    const ownEntry = (id) => !this._config.entry_id
      || hass.states[id]?.attributes?.energy_wallet?.entry_id === this._config.entry_id;
    for (const [id, entry] of Object.entries(hass.entities || {})) {
      if (entry.platform !== "energy_wallet" || !entry.translation_key || !id.startsWith("sensor.")) continue;
      if (!hass.states[id] || !ownEntry(id) || map[entry.translation_key]) continue;
      map[entry.translation_key] = id;
    }
    const prefix = this._config.prefix || "sensor.energy_wallet_";
    for (const [key, slug] of Object.entries(SLUGS)) {
      if (!map[key] && hass.states[prefix + slug] && ownEntry(prefix + slug)) map[key] = prefix + slug;
    }
    Object.assign(map, this._config.entities || {});
    this._ids = map;
    return map;
  }

  _st(key) {
    const id = this._resolve()[key];
    return id ? this._hass.states[id] : undefined;
  }

  _n(key) {
    const n = parseFloat(this._st(key)?.state);
    return Number.isFinite(n) ? n : null;
  }

  _attr(key, attr) { return this._st(key)?.attributes?.[attr]; }

  _signature() {
    if (!this._hass) return "";
    return Object.values(this._resolve()).map((id) => {
      const s = this._hass.states[id];
      return s ? `${s.state}@${s.last_updated}` : "-";
    }).join("|") + `|${this._period}|${this._historyStamp || 0}`;
  }

  /* Daily trend data from recorder long-term statistics. Unlike the raw state history (which the
   * recorder purges after purge_keep_days, 10 by default), statistics are kept indefinitely, so
   * history_days is not capped by the purge setting. The "state" of a daily bucket is the sensor's
   * value at the end of that day: the day's total for the daily sensors (they reset at midnight)
   * and the closing balance for the deposit. Today's values come from the live state instead
   * (see _trendDays), because today's bucket only covers hours already compiled. */
  async _maybeLoadHistory() {
    if (!this._historyDays || !this._hass?.callWS || this._historyLoading) return;
    if (this._historyAt && Date.now() - this._historyAt < HISTORY_REFRESH_MS) return;
    const ids = this._resolve();
    const wanted = TREND_KEYS.filter((k) => ids[k]);
    if (!wanted.length) return;
    this._historyLoading = true;
    this._historyAt = Date.now();
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - this._historyDays + 1);
      const res = await this._hass.callWS({
        type: "recorder/statistics_during_period",
        start_time: start.toISOString(),
        period: "day",
        statistic_ids: wanted.map((k) => ids[k]),
        types: ["state"],
      });
      this._history = this._aggregateHistory(res || {}, wanted, ids, start);
    } catch (err) {
      console.warn("energy-wallet-dashboard-card: statistics unavailable", err);
      this._history = { days: [], error: true };
    } finally {
      this._historyLoading = false;
      this._historyStamp = Date.now();
      this._lastSignature = null;
      this._render();
    }
  }

  /* One entry per calendar day from start to today, filled from the daily statistics rows. */
  _aggregateHistory(res, keys, ids, start) {
    const days = [];
    for (let d = new Date(start); d <= new Date(); d.setDate(d.getDate() + 1)) {
      days.push({ date: dayKey(d), label: `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}` });
    }
    const byDate = Object.fromEntries(days.map((d) => [d.date, d]));
    for (const key of keys) {
      for (const row of (res[ids[key]] || [])) {
        const v = Number(row.state);
        if (row.state === null || row.state === undefined || !Number.isFinite(v)) continue;
        const day = byDate[dayKey(new Date(row.start))];
        if (day) day[key] = v;
      }
    }
    // Carry the deposit balance forward over days without a statistics row.
    let last = null;
    for (const d of days) {
      if (d.deposit_actual_balance === undefined) d.deposit_actual_balance = last;
      else last = d.deposit_actual_balance;
    }
    return { days };
  }

  /* Loaded days with today's entry patched from the live sensor states, so the last bar and the
   * end of the balance line follow the current values between statistics reloads. */
  _trendDays() {
    const days = this._history?.days;
    if (!days || !days.length) return days;
    const lastDay = days[days.length - 1];
    if (lastDay.date !== dayKey(new Date())) return days;
    const today = { ...lastDay };
    for (const key of TREND_KEYS) {
      const v = this._n(key);
      if (v !== null) today[key] = v;
    }
    return [...days.slice(0, -1), today];
  }

  /* ---------- formatting ---------- */

  _money(v, digits) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    const d = digits ?? (Math.abs(v) >= 1000 ? 0 : 2);
    return new Intl.NumberFormat(this._lang(), {
      style: "currency", currency: "PLN", minimumFractionDigits: d, maximumFractionDigits: d,
    }).format(v);
  }

  _num(v, digits = 2) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    return new Intl.NumberFormat(this._lang(), { minimumFractionDigits: 0, maximumFractionDigits: digits }).format(v);
  }

  _price(v) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    return `${new Intl.NumberFormat(this._lang(), { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(v)} ${this._t("perKwh")}`;
  }

  _axisMoney(v) {
    return `${new Intl.NumberFormat(this._lang(), { maximumFractionDigits: Math.abs(v) < 10 ? 2 : 0 }).format(v)} zł`;
  }

  _monthLabel(ym) {
    const [y, m] = String(ym).split("-").map(Number);
    if (!y || !m) return ym;
    return new Intl.DateTimeFormat(this._lang(), { month: "short", year: "2-digit" }).format(new Date(y, m - 1, 1));
  }

  /* ---------- sections ---------- */

  _entityAttr(key) {
    const id = this._resolve()[key];
    return id ? ` data-entity="${esc(id)}"` : "";
  }

  _hero() {
    const bal = this._n("deposit_actual_balance");
    const oldest = this._st("deposit_oldest_block")?.attributes || {};
    const oldestRemaining = this._n("deposit_oldest_block");
    const expiring = this._n("deposit_expiring_soon");
    const forfeited = this._attr("deposit_actual_balance", "suma_przepadla_dotychczas");
    const share = oldest.kwota_pierwotna ? Math.max(0, Math.min(1, (oldestRemaining ?? 0) / oldest.kwota_pierwotna)) : 0;
    const daysLeft = oldest.dni_do_wygasniecia;
    const R = 34, C = 2 * Math.PI * R;
    const urgent = Number.isFinite(daysLeft) && daysLeft <= 60;
    return `
      <section class="hero">
        <button class="hero-main"${this._entityAttr("deposit_actual_balance")}>
          <span class="eyebrow">${this._t("depositBalance")}</span>
          <span class="big">${this._money(bal, 2)}</span>
          <span class="kwh">
            <span><ha-icon icon="mdi:white-balance-sunny"></ha-icon><b>${this._num(this._n("deposit_kwh_remaining_day"), 0)}</b> ${this._t("kwhDay")}</span>
            <span><ha-icon icon="mdi:weather-night"></ha-icon><b>${this._num(this._n("deposit_kwh_remaining_night"), 0)}</b> ${this._t("kwhNight")}</span>
          </span>
        </button>
        <button class="hero-ring ${urgent ? "urgent" : ""}"${this._entityAttr("deposit_oldest_block")}
          data-tip="${esc(`${this._t("oldestBlock")} ${oldest.pochodzenie ?? ""}\n${this._t("initial")}: ${this._money(oldest.kwota_pierwotna)}\n${this._t("remaining")}: ${this._money(oldestRemaining)}\n${this._t("expires")}: ${oldest.wygasa ?? "—"}`)}">
          <svg viewBox="0 0 84 84" width="84" height="84">
            <circle cx="42" cy="42" r="${R}" class="ring-bg"/>
            <circle cx="42" cy="42" r="${R}" class="ring-fg" stroke-dasharray="${(share * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 42 42)"/>
            <text x="42" y="40" class="ring-num">${Number.isFinite(daysLeft) ? daysLeft : "—"}</text>
            <text x="42" y="54" class="ring-unit">${this._t("days")}</text>
          </svg>
          <span class="ring-text">
            <span class="eyebrow">${this._t("oldestBlock")} ${esc(oldest.pochodzenie ?? "")}</span>
            <b>${this._money(oldestRemaining)}</b>
            <span class="muted">${this._t("expires")} ${esc(oldest.wygasa ?? "—")}</span>
          </span>
        </button>
        <div class="hero-side">
          <button class="mini ${expiring > 0 ? "warn" : ""}"${this._entityAttr("deposit_expiring_soon")}>
            <span>${this._t("expiringSoon")}</span><b>${this._money(expiring)}</b>
          </button>
          <div class="mini"><span>${this._t("forfeited")}</span><b>${this._money(Number(forfeited) || 0)}</b></div>
          <button class="mini buy"${this._entityAttr("buy_price")}><span>${this._t("buyNow")}</span><b>${this._price(this._n("buy_price"))}</b></button>
          <button class="mini sell"${this._entityAttr("sell_price")}><span>${this._t("sellNow")}</span><b>${this._price(this._n("sell_price"))}</b></button>
        </div>
      </section>`;
  }

  _periodPanel() {
    const p = this._period;
    const cost = this._n(`purchase_cost_${p}`);
    const paid = this._n(`purchase_cost_${p}_with_deposit`);
    const used = this._n(`deposit_used_${p}`) ?? (cost !== null && paid !== null ? cost - paid : null);
    const rev = this._n(`sale_revenue_${p}`);
    const balance = p === "total" ? (rev !== null && cost !== null ? rev - cost : null) : this._n(`balance_${p}`);
    const kwhIn = this._attr(`purchase_cost_${p}`, "energy_kwh");
    const kwhOut = this._attr(`sale_revenue_${p}`, "energy_kwh");
    const coverage = cost ? Math.max(0, Math.min(1, (used ?? 0) / cost)) : 0;
    const kwh = (v) => (Number.isFinite(v) ? `${this._num(v, 1)} kWh` : "&nbsp;");
    const R = 44, C = 2 * Math.PI * R;
    return `
      <section class="panel period">
        <div class="tabs" role="tablist">
          ${DASH_PERIODS.map((k) => `<button role="tab" class="tab ${k === p ? "active" : ""}" data-period="${k}" aria-selected="${k === p}">${this._t(k)}</button>`).join("")}
        </div>
        <div class="period-body">
          <div class="donut" data-tip="${esc(`${this._t("covered")}: ${this._money(used)}\n${this._t("paid")}: ${this._money(paid)}`)}">
            <svg viewBox="0 0 110 110" width="120" height="120">
              <circle cx="55" cy="55" r="${R}" class="donut-paid"/>
              <circle cx="55" cy="55" r="${R}" class="donut-depo" stroke-dasharray="${(coverage * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 55 55)"/>
              <text x="55" y="54" class="donut-num">${Math.round(coverage * 100)}%</text>
              <text x="55" y="68" class="donut-unit">${this._t("coverage")}</text>
            </svg>
          </div>
          <div class="kpis">
            <button class="kpi cost"${this._entityAttr(`purchase_cost_${p}`)}><span class="label">${this._t("cost")}</span><span class="value">${this._money(cost)}</span><span class="sub">${kwh(kwhIn)}</span></button>
            <button class="kpi depo"${this._entityAttr(`deposit_used_${p}`)}><span class="label">${this._t("covered")}</span><span class="value">${this._money(used)}</span><span class="sub">&nbsp;</span></button>
            <button class="kpi paid"${this._entityAttr(`purchase_cost_${p}_with_deposit`)}><span class="label">${this._t("paid")}</span><span class="value">${this._money(paid)}</span><span class="sub">&nbsp;</span></button>
            <button class="kpi rev"${this._entityAttr(`sale_revenue_${p}`)}><span class="label">${this._t("revenue")}</span><span class="value">${this._money(rev)}</span><span class="sub">${kwh(kwhOut)}</span></button>
            <button class="kpi bal ${balance === null ? "" : balance >= 0 ? "pos" : "neg"}"${p === "total" ? "" : this._entityAttr(`balance_${p}`)}><span class="label">${this._t("balance")}</span><span class="value">${this._money(balance)}</span><span class="sub">&nbsp;</span></button>
          </div>
        </div>
      </section>`;
  }

  _panel(cls, title, chart, extra = "", legend = "") {
    return `
      <section class="panel ${cls}">
        <div class="panel-head"><h3>${title}</h3>${legend ? `<div class="legend">${legend}</div>` : ""}</div>
        ${chart ? `<div class="chart" data-chart="${chart}"></div>` : ""}
        ${extra}
      </section>`;
  }

  _legend(items) {
    return items.map(([cls, label]) => `<span><i class="${cls}"></i>${label}</span>`).join("");
  }

  _invoicePanel() {
    const noCorr = this._n("invoice_no_correction");
    const withDep = this._n("invoice_with_deposit");
    const a = this._st("invoice_with_deposit")?.attributes || {};
    const fee = Number(a.monthly_fee ?? this._attr("invoice_no_correction", "monthly_fee")) || 0;
    const purchase = Number(a.purchase_cost_month ?? this._attr("invoice_no_correction", "purchase_cost_month")) || 0;
    const corr = Number(a.deposit_correction) || (noCorr !== null && withDep !== null ? noCorr - withDep : 0);
    const max = Math.max(noCorr || 0, fee + purchase, 0.01);
    const pct = (v) => `${Math.max(0, (v / max) * 100).toFixed(2)}%`;
    const peak = Number(a.imp_peak_kwh), off = Number(a.imp_offpeak_kwh);
    const zoneTotal = (peak || 0) + (off || 0);
    return `
      <section class="panel invoice">
        <div class="panel-head"><h3>${this._t("invoice")}</h3>
          <div class="legend">${this._legend([["fee", this._t("fixedFee")], ["cost", this._t("purchase")], ["depo", this._t("correction")]])}</div>
        </div>
        <div class="inv-row">
          <button class="inv-label"${this._entityAttr("invoice_no_correction")}><span>${this._t("noCorrection")}</span><b>${this._money(noCorr)}</b></button>
          <div class="hbar">
            <span class="seg fee" style="width:${pct(fee)}" data-tip="${esc(`${this._t("fixedFee")}: ${this._money(fee)}`)}"></span>
            <span class="seg cost" style="width:${pct(purchase)}" data-tip="${esc(`${this._t("purchase")}: ${this._money(purchase)}`)}"></span>
          </div>
        </div>
        <div class="inv-row">
          <button class="inv-label"${this._entityAttr("invoice_with_deposit")}><span>${this._t("withDeposit")}</span><b class="good">${this._money(withDep)}</b></button>
          <div class="hbar">
            <span class="seg fee" style="width:${pct(fee)}" data-tip="${esc(`${this._t("fixedFee")}: ${this._money(fee)}`)}"></span>
            <span class="seg cost" style="width:${pct(Math.max(0, purchase - corr))}" data-tip="${esc(`${this._t("purchase")}: ${this._money(purchase - corr)}`)}"></span>
            <span class="seg depo hatch" style="width:${pct(Math.min(corr, purchase))}" data-tip="${esc(`${this._t("correction")}: −${this._money(corr)}`)}"></span>
          </div>
        </div>
        <div class="inv-foot">
          <span class="pill depo">−${this._money(corr)} ${this._t("savings")}</span>
          ${zoneTotal > 0 ? `
            <div class="zone-split" data-tip="${esc(`${this._t("peak")}: ${this._num(peak, 1)} kWh\n${this._t("offpeak")}: ${this._num(off, 1)} kWh`)}">
              <span class="z day" style="flex:${peak || 0}"></span><span class="z night" style="flex:${off || 0}"></span>
            </div>
            <span class="muted small"><ha-icon icon="mdi:white-balance-sunny"></ha-icon>${this._num(peak, 1)} kWh · <ha-icon icon="mdi:weather-night"></ha-icon>${this._num(off, 1)} kWh</span>` : ""}
        </div>
      </section>`;
  }

  _tariffPanel() {
    const dd = this._n("g12_distribution_day"), dn = this._n("g12_distribution_night");
    const sd = this._n("g12_sale_day"), sn = this._n("g12_sale_night");
    const df = this._n("g12_distribution_fixed"), sf = this._n("g12_sale_fixed");
    if ([dd, dn, sd, sn].every((v) => v === null)) return "";
    const max = Math.max((dd || 0) + (sd || 0), (dn || 0) + (sn || 0), 0.01);
    const pct = (v) => `${Math.max(0, ((v || 0) / max) * 100).toFixed(2)}%`;
    const row = (icon, label, dist, sale, distKey, saleKey) => `
      <div class="g12-row">
        <span class="g12-label"><ha-icon icon="${icon}"></ha-icon>${label}</span>
        <div class="hbar">
          <span class="seg dist" style="width:${pct(dist)}"${this._entityAttr(distKey)} data-tip="${esc(`${this._t("distribution")}: ${this._price(dist)}`)}"></span>
          <span class="seg sale" style="width:${pct(sale)}"${this._entityAttr(saleKey)} data-tip="${esc(`${this._t("saleComp")}: ${this._price(sale)}`)}"></span>
        </div>
        <b class="g12-sum">${this._price((dist || 0) + (sale || 0))}</b>
      </div>`;
    return `
      <section class="panel tariff">
        <div class="panel-head"><h3>${this._t("tariff")}</h3>
          <div class="legend">${this._legend([["dist", this._t("distribution")], ["sale", this._t("saleComp")]])}</div>
        </div>
        ${row("mdi:white-balance-sunny", this._t("day"), dd, sd, "g12_distribution_day", "g12_sale_day")}
        ${row("mdi:weather-night", this._t("night"), dn, sn, "g12_distribution_night", "g12_sale_night")}
        <div class="g12-fixed">
          <button class="mini"${this._entityAttr("g12_distribution_fixed")}><span>${this._t("distribution")} · ${this._t("fixedMonthly")}</span><b>${this._money(df)}</b></button>
          <button class="mini"${this._entityAttr("g12_sale_fixed")}><span>${this._t("saleComp")} · ${this._t("fixedMonthly")}</span><b>${this._money(sf)}</b></button>
        </div>
        <div class="muted small">${this._t("depoNote")}</div>
      </section>`;
  }

  /* ---------- charts (drawn at the container's real pixel width) ---------- */

  /* Last 12 monthly invoices from recorder long-term statistics ("state" at the end of each
   * month) - same data as a statistics-graph card with period: month, stat_types: [state]. */
  async _maybeLoadInvoices() {
    if (!this._hass?.callWS || this._invLoading) return;
    if (this._invAt && Date.now() - this._invAt < HISTORY_REFRESH_MS) return;
    const ids = this._resolve();
    const cfg = this._config.invoice_history;
    const total = (Array.isArray(cfg) ? cfg[0] : cfg?.total) || ids.invoice_no_correction;
    const depo = (Array.isArray(cfg) ? cfg[1] : cfg?.deposit) || ids.invoice_with_deposit;
    const statIds = [total, depo].filter(Boolean);
    if (!statIds.length) return;
    this._invLoading = true;
    this._invAt = Date.now();
    const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    try {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      const res = await this._hass.callWS({
        type: "recorder/statistics_during_period",
        start_time: start.toISOString(),
        period: "month",
        statistic_ids: statIds,
        types: ["state"],
      });
      const months = [];
      for (let i = 0; i < 12; i++) {
        const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        months.push({ key: key(d), date: d });
      }
      const byKey = Object.fromEntries(months.map((m) => [m.key, m]));
      const put = (id, field) => {
        for (const row of (res?.[id] || [])) {
          const v = Number(row.state);
          const m = byKey[key(new Date(row.start))];
          if (m && row.state !== null && row.state !== undefined && Number.isFinite(v)) m[field] = v;
        }
      };
      put(total, "total");
      put(depo, "deposit");
      this._invoices = { months };
    } catch (err) {
      console.warn("energy-wallet-dashboard-card: invoice statistics unavailable", err);
      this._invoices = { months: [], error: true };
    } finally {
      this._invLoading = false;
      this._historyStamp = Date.now();
      this._lastSignature = null;
      this._render();
    }
  }

  _chartInvoices(W) {
    const inv = this._invoices;
    if (!inv) return `<div class="placeholder">${this._t("loading")}</div>`;
    const all = inv.months;
    const filled = all.filter((m) => Number.isFinite(m.total) || Number.isFinite(m.deposit));
    if (!filled.length) return `<div class="placeholder">${this._t("noHistory")}</div>`;
    const H = 230, L = 50, R = 8, T = 20, B = 30;
    const max = Math.max(...all.map((m) => Math.max(m.total || 0, m.deposit || 0)), 1);
    const ticks = niceTicks(0, max, 4);
    const y = lin(0, ticks[ticks.length - 1], H - B, T);
    const slot = (W - L - R) / all.length;
    const bw = Math.max(4, Math.min(26, slot * 0.34));
    const fmtM = (d) => new Intl.DateTimeFormat(this._lang(), { month: "short", year: "2-digit" }).format(d);
    const ok = Number.isFinite;
    const bars = all.map((m, i) => {
      const cx = L + slot * i + slot / 2;
      const t = m.total, d = m.deposit;
      const tip = `${fmtM(m.date)}\n${this._t("noCorrection")}: ${this._money(ok(t) ? t : null)}\n${this._t("withDeposit")}: ${this._money(ok(d) ? d : null)}`
        + (ok(t) && ok(d) ? `\n${this._t("saved")}: ${this._money(t - d)}` : "");
      return `
        <g${ok(t) || ok(d) ? ` data-tip="${esc(tip)}"` : ""}>
          <rect class="hit" x="${(cx - slot / 2).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${H - B - T}"/>
          ${ok(t) && t > 0 ? `<rect class="bar inv" x="${(cx - bw - 1).toFixed(1)}" y="${y(t).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(t)).toFixed(1)}" rx="3"/>` : ""}
          ${ok(d) && d > 0 ? `<rect class="bar depo" x="${(cx + 1).toFixed(1)}" y="${y(d).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(d)).toFixed(1)}" rx="3"/>` : ""}
          ${ok(t) && slot > 52 ? `<text class="val muted-val" x="${(cx - bw / 2 - 1).toFixed(1)}" y="${(y(t) - 5).toFixed(1)}" text-anchor="middle">${this._num(t, 0)}</text>` : ""}
          ${ok(d) && slot > 52 ? `<text class="val depo-val" x="${(cx + bw / 2 + 1).toFixed(1)}" y="${(y(d) - 5).toFixed(1)}" text-anchor="middle">${this._num(d, 0)}</text>` : ""}
          <text class="ax" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${esc(slot > 34 ? fmtM(m.date) : String(m.date.getMonth() + 1))}</text>
        </g>`;
    }).join("");
    const sumT = filled.reduce((s, m) => s + (m.total || 0), 0);
    const sumD = filled.reduce((s, m) => s + (m.deposit || 0), 0);
    const n = filled.length;
    return `
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        ${ticks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>
          <text class="ax" x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${this._axisMoney(v)}</text>`).join("")}
        ${bars}
      </svg>
      <div class="inv-stats">
        <div class="mini"><span>${this._t("sum")} · ${this._t("noCorrection")}</span><b>${this._money(sumT)}</b></div>
        <div class="mini"><span>${this._t("sum")} · ${this._t("withDeposit")}</span><b class="depo-txt">${this._money(sumD)}</b></div>
        <div class="mini"><span>${this._t("saved")}</span><b class="good-txt">${this._money(sumT - sumD)}</b></div>
        <div class="mini"><span>${this._t("avg")} (${n})</span><b>${this._money(sumT / n)} → ${this._money(sumD / n)}</b></div>
      </div>`;
  }

  _chartBlocks(W) {
    const blocks = this._attr("deposit_blocks", "bloki");
    if (!Array.isArray(blocks) || !blocks.length) return "";
    const H = 220, L = 46, R = 8, T = 18, B = 30;
    const max = Math.max(...blocks.map((b) => Number(b.kwota_pierwotna) || 0), 1);
    const ticks = niceTicks(0, max, 4);
    const y = lin(0, ticks[ticks.length - 1], H - B, T);
    const slot = (W - L - R) / blocks.length;
    const bw = Math.max(6, Math.min(44, slot * 0.66));
    const bars = blocks.map((b, i) => {
      const cx = L + slot * i + slot / 2;
      const init = Number(b.kwota_pierwotna) || 0, rem = Number(b.pozostalo) || 0;
      const status = b.status || "aktywny";
      const tip = `${this._monthLabel(b.pochodzenie)} (${b.pochodzenie})\n${this._t("initial")}: ${this._money(init)}\n${this._t("remaining")}: ${this._money(rem)}\n${this._t("expires")}: ${b.wygasa}\n${this._t("status")}: ${this._t("statuses")[status] || status}${b.szacowany ? " *" : ""}`;
      const label = slot > 34 ? this._monthLabel(b.pochodzenie) : String(b.pochodzenie).slice(5);
      return `
        <g data-tip="${esc(tip)}">
          <rect class="hit" x="${(cx - slot / 2).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${H - B - T}"/>
          <rect class="blk-init" x="${(cx - bw / 2).toFixed(1)}" y="${y(init).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(init)).toFixed(1)}" rx="4"/>
          ${rem > 0 ? `<rect class="blk-rem ${status}" x="${(cx - bw / 2).toFixed(1)}" y="${y(rem).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(rem)).toFixed(1)}" rx="4"/>` : ""}
          ${rem > 0 && slot > 40 ? `<text class="val" x="${cx.toFixed(1)}" y="${(y(init) - 5).toFixed(1)}" text-anchor="middle">${this._num(rem, 0)}</text>` : ""}
          <text class="ax" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${esc(label)}</text>
        </g>`;
    }).join("");
    return `
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        ${ticks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>
          <text class="ax" x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${this._axisMoney(v)}</text>`).join("")}
        ${bars}
      </svg>`;
  }

  _chartHistory(W) {
    const hist = this._attr("deposit_blocks", "historia_miesieczna");
    if (!Array.isArray(hist) || !hist.length) return "";
    const rows = [...hist].sort((a, b) => String(a.miesiac).localeCompare(String(b.miesiac)));
    const H = 230, L = 50, R = 8, T = 14, B = 30;
    const up = Math.max(...rows.map((r) => Number(r.eksport) || 0), 1);
    const down = Math.max(...rows.map((r) => Number(r.pobor) || 0), 1);
    const ticks = niceTicks(-down, up, 5);
    const y = lin(ticks[0], ticks[ticks.length - 1], H - B, T);
    const slot = (W - L - R) / rows.length;
    const bw = Math.max(5, Math.min(36, slot * 0.6));
    const pts = [];
    const bars = rows.map((r, i) => {
      const cx = L + slot * i + slot / 2;
      const ex = Number(r.eksport) || 0, po = Number(r.pobor) || 0, net = Number(r.zmiana_netto) || ex - po;
      pts.push([cx, y(net)]);
      const alloc = (r.alokacja || []).map((a) => `  ${a.blok}: ${this._money(a.kwota)}`).join("\n");
      const tip = `${this._monthLabel(r.miesiac)} (${r.miesiac})\n${this._t("export")}: ${this._money(ex)}\n${this._t("draw")}: ${this._money(po)}\n${this._t("net")}: ${this._money(net)}`
        + (alloc ? `\n${this._t("allocation")}:\n${alloc}` : "")
        + (Number(r.niepokryte) > 0 ? `\n${this._t("uncovered")}: ${this._money(Number(r.niepokryte))}` : "");
      const label = slot > 34 ? this._monthLabel(r.miesiac) : String(r.miesiac).slice(5);
      return `
        <g data-tip="${esc(tip)}">
          <rect class="hit" x="${(cx - slot / 2).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${H - B - T}"/>
          ${ex > 0 ? `<rect class="bar sell" x="${(cx - bw / 2).toFixed(1)}" y="${y(ex).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(ex)).toFixed(1)}" rx="3"/>` : ""}
          ${po > 0 ? `<rect class="bar buy" x="${(cx - bw / 2).toFixed(1)}" y="${y(0).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(-po) - y(0)).toFixed(1)}" rx="3"/>` : ""}
          ${Number(r.niepokryte) > 0 ? `<rect class="bar uncovered" x="${(cx - bw / 2).toFixed(1)}" y="${y(-po).toFixed(1)}" width="${bw.toFixed(1)}" height="3"/>` : ""}
          <text class="ax" x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle">${esc(label)}</text>
        </g>`;
    }).join("");
    const netPath = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join("");
    return `
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        ${ticks.map((v) => `<line class="grid ${v === 0 ? "zero" : ""}" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>
          <text class="ax" x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${this._axisMoney(v)}</text>`).join("")}
        ${bars}
        <path class="line net" d="${netPath}"/>
        ${pts.map(([px, py]) => `<circle class="net-dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3"/>`).join("")}
      </svg>`;
  }

  _chartTrend(W) {
    const days = this._trendDays();
    if (!days) return `<div class="placeholder">${this._t("loading")}</div>`;
    if (!days.some((d) => d.purchase_cost_today || d.sale_revenue_today)) return `<div class="placeholder">${this._t("noHistory")}</div>`;
    const H = 210, L = 46, R = 8, T = 12, B = 26;
    const max = Math.max(...days.map((d) => Math.max(d.purchase_cost_today || 0, d.sale_revenue_today || 0)), 1);
    const ticks = niceTicks(0, max, 4);
    const y = lin(0, ticks[ticks.length - 1], H - B, T);
    const slot = (W - L - R) / days.length;
    const bw = Math.max(2, Math.min(14, slot * 0.38));
    const labelEvery = Math.ceil(48 / slot);
    const bars = days.map((d, i) => {
      const cx = L + slot * i + slot / 2;
      const cost = d.purchase_cost_today || 0, rev = d.sale_revenue_today || 0;
      const used = Math.min(cost, d.deposit_used_today || 0);
      const tip = `${d.date}\n${this._t("cost")}: ${this._money(cost)}\n${this._t("covered")}: ${this._money(used)}\n${this._t("paid")}: ${this._money(cost - used)}\n${this._t("revenue")}: ${this._money(rev)}`;
      return `
        <g data-tip="${esc(tip)}">
          <rect class="hit" x="${(cx - slot / 2).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${H - B - T}"/>
          ${cost > 0 ? `<rect class="bar buy" x="${(cx - bw - 0.5).toFixed(1)}" y="${y(cost).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(cost)).toFixed(1)}" rx="2"/>` : ""}
          ${used > 0 ? `<rect class="bar depo" x="${(cx - bw - 0.5).toFixed(1)}" y="${y(used).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(used)).toFixed(1)}" rx="2"/>` : ""}
          ${rev > 0 ? `<rect class="bar sell" x="${(cx + 0.5).toFixed(1)}" y="${y(rev).toFixed(1)}" width="${bw.toFixed(1)}" height="${(y(0) - y(rev)).toFixed(1)}" rx="2"/>` : ""}
          ${i % labelEvery === 0 ? `<text class="ax" x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle">${d.label}</text>` : ""}
        </g>`;
    }).join("");
    return `
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        ${ticks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>
          <text class="ax" x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${this._axisMoney(v)}</text>`).join("")}
        ${bars}
      </svg>`;
  }

  _chartBalance(W) {
    const days = this._trendDays();
    if (!days) return `<div class="placeholder">${this._t("loading")}</div>`;
    const pts = days.map((d, i) => [i, d.deposit_actual_balance]).filter(([, v]) => Number.isFinite(v));
    if (pts.length < 2) return `<div class="placeholder">${this._t("noHistory")}</div>`;
    const H = 210, L = 54, R = 10, T = 14, B = 26;
    const vals = pts.map(([, v]) => v);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = (hi - lo) * 0.15 || Math.max(1, hi * 0.05);
    const ticks = niceTicks(Math.max(0, lo - pad), hi + pad, 4);
    const x = lin(0, days.length - 1, L, W - R);
    const y = lin(ticks[0], ticks[ticks.length - 1], H - B, T);
    const line = pts.map(([i, v], k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const area = `${line}L${x(pts[pts.length - 1][0]).toFixed(1)},${(H - B).toFixed(1)}L${x(pts[0][0]).toFixed(1)},${(H - B).toFixed(1)}Z`;
    const labelEvery = Math.ceil(48 / ((W - L - R) / days.length));
    const slot = (W - L - R) / Math.max(1, days.length - 1);
    const hits = pts.map(([i, v]) => `<rect class="hit" x="${(x(i) - slot / 2).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${H - B - T}" data-tip="${esc(`${days[i].date}\n${this._t("depositBalance")}: ${this._money(v, 2)}`)}"/>`).join("");
    const [li, lv] = pts[pts.length - 1];
    return `
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <defs><linearGradient id="gDepo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--ew-depo)" stop-opacity=".4"/><stop offset="1" stop-color="var(--ew-depo)" stop-opacity="0"/>
        </linearGradient></defs>
        ${ticks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>
          <text class="ax" x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${this._axisMoney(v)}</text>`).join("")}
        ${days.map((d, i) => (i % labelEvery === 0 ? `<text class="ax" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${d.label}</text>` : "")).join("")}
        <path class="area-depo" d="${area}"/>
        <path class="line depo" d="${line}"/>
        <circle class="end-dot" cx="${x(li).toFixed(1)}" cy="${y(lv).toFixed(1)}" r="4"/>
        ${hits}
      </svg>`;
  }

  _drawCharts() {
    if (!this.shadowRoot) return;
    const draw = {
      invoices: (w) => this._chartInvoices(w),
      blocks: (w) => this._chartBlocks(w),
      history: (w) => this._chartHistory(w),
      trend: (w) => this._chartTrend(w),
      balance: (w) => this._chartBalance(w),
    };
    this.shadowRoot.querySelectorAll("[data-chart]").forEach((el) => {
      const w = Math.floor(el.clientWidth);
      if (!w) return;
      el.innerHTML = draw[el.dataset.chart]?.(w) || `<div class="placeholder">—</div>`;
    });
  }

  /* ---------- render ---------- */

  _render() {
    if (!this.shadowRoot || !this._config) return;
    if (!this._hass) { this.shadowRoot.innerHTML = ""; return; }
    const ids = this._resolve();
    let body;
    if (!Object.keys(ids).length) {
      body = `<div class="empty">${this._t("noEntities")}</div>`;
    } else {
      const trend = this._historyDays ? `
        ${this._panel("trend", `${this._t("trend")} (${this._historyDays})`, "trend", "",
          this._legend([["buy", this._t("cost")], ["depo", this._t("covered")], ["sell", this._t("revenue")]]))}
        ${this._panel("balance", this._t("trendBalance"), "balance")}` : "";
      body = `
        ${this._hero()}
        <div class="grid">
          ${this._periodPanel()}
          ${this._invoicePanel()}
          ${this._panel("invoices wide", this._t("invoices"), "invoices", "",
            this._legend([["fee", this._t("noCorrection")], ["depo", this._t("withDeposit")]]))}
          ${trend}
          ${this._panel("blocks", this._t("blocks"), "blocks", "",
            this._legend([["aktywny", this._t("statuses").aktywny], ["wygasa_wkrotce", this._t("statuses").wygasa_wkrotce], ["used", this._t("statuses").wykorzystany]]))}
          ${this._panel("history", this._t("history"), "history", "",
            this._legend([["sell", this._t("export")], ["buy", this._t("draw")], ["net", this._t("net")]]))}
          ${this._tariffPanel()}
        </div>`;
    }
    this.shadowRoot.innerHTML = `
      <style>${DASH_STYLE}</style>
      <ha-card>
        <div class="header"><span>${esc(this._config.title ?? this._t("title"))}</span></div>
        <div class="content">${body}</div>
        <div class="tip" hidden></div>
      </ha-card>`;
    this._bind();
    requestAnimationFrame(() => this._drawCharts());
  }

  _bind() {
    const root = this.shadowRoot;
    root.querySelectorAll(".tab").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._period = el.dataset.period;
      this._lastSignature = null;
      this._render();
    }));
    const card = root.querySelector("ha-card");
    const tip = root.querySelector(".tip");
    if (!card || !tip) return;
    const show = (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.tip !== undefined);
      if (!el) { tip.hidden = true; return; }
      tip.innerHTML = esc(el.dataset.tip).replace(/\n/g, "<br>");
      tip.hidden = false;
      const box = card.getBoundingClientRect();
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let left = ev.clientX - box.left + 14;
      let top = ev.clientY - box.top - th - 10;
      if (left + tw > box.width - 4) left = ev.clientX - box.left - tw - 14;
      if (top < 4) top = ev.clientY - box.top + 18;
      tip.style.left = `${Math.max(4, left)}px`;
      tip.style.top = `${top}px`;
    };
    card.addEventListener("pointermove", show);
    card.addEventListener("pointerdown", show);
    card.addEventListener("pointerleave", () => { tip.hidden = true; });
    card.addEventListener("click", (ev) => {
      const el = ev.composedPath().find((n) => n.dataset?.entity);
      if (!el) return;
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }));
    });
  }
}

const DASH_STYLE = `
  :host {
    --ew-buy: var(--error-color, #e5484d);
    --ew-sell: var(--success-color, #30a46c);
    --ew-depo: #7c66dc;
    --ew-warn: var(--warning-color, #f5a524);
    --ew-day: #f5b546;
    --ew-night: #4c6ef5;
    --ew-fee: color-mix(in srgb, var(--primary-text-color, #212121) 35%, transparent);
    --ew-surface: color-mix(in srgb, var(--primary-text-color, #212121) 5%, transparent);
    --ew-line: color-mix(in srgb, var(--primary-text-color, #212121) 10%, transparent);
    display: block;
  }
  ha-card { position: relative; overflow: visible; }
  .header { padding: 16px 20px 0; font-size: 1.25em; font-weight: 600; color: var(--primary-text-color); letter-spacing: .01em; }
  .content { padding: 14px 16px 18px; display: grid; gap: 14px; color: var(--primary-text-color); }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
  [data-entity] { cursor: pointer; }
  ha-icon { --mdc-icon-size: 16px; vertical-align: -3px; margin-right: 3px; color: var(--secondary-text-color); }
  .muted { color: var(--secondary-text-color); }
  .small { font-size: .8em; }
  .eyebrow { font-size: .78em; text-transform: uppercase; letter-spacing: .06em; color: var(--secondary-text-color); }

  /* hero */
  .hero {
    display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1.2fr); gap: 14px; align-items: stretch;
    padding: 18px; border-radius: 18px;
    background:
      radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--ew-depo) 22%, transparent), transparent 60%),
      radial-gradient(100% 120% at 100% 100%, color-mix(in srgb, var(--ew-sell) 14%, transparent), transparent 55%),
      var(--ew-surface);
  }
  .hero-main { display: grid; align-content: center; gap: 4px; }
  .hero-main .big { font-size: 2.4em; font-weight: 700; line-height: 1.1; letter-spacing: -.01em; }
  .hero-main .kwh { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: .85em; color: var(--secondary-text-color); margin-top: 4px; }
  .hero-main .kwh b { color: var(--primary-text-color); font-weight: 600; margin-right: 3px; }
  .hero-ring { display: flex; align-items: center; gap: 12px; }
  .ring-bg { fill: none; stroke: var(--ew-line); stroke-width: 8; }
  .ring-fg { fill: none; stroke: var(--ew-depo); stroke-width: 8; stroke-linecap: round; transition: stroke-dasharray .6s; }
  .hero-ring.urgent .ring-fg { stroke: var(--ew-warn); }
  .ring-num { font-size: 20px; font-weight: 700; text-anchor: middle; fill: var(--primary-text-color); }
  .ring-unit { font-size: 10px; text-anchor: middle; fill: var(--secondary-text-color); }
  .ring-text { display: grid; gap: 2px; min-width: 0; }
  .ring-text b { font-size: 1.25em; }
  .ring-text .muted { font-size: .82em; }
  .hero-side { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .mini { display: grid; gap: 2px; padding: 8px 10px; border-radius: 12px; background: var(--card-background-color, #fff); border: 1px solid var(--ew-line); min-width: 0; }
  .mini span { font-size: .74em; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mini b { font-size: .95em; font-weight: 600; white-space: nowrap; }
  .mini.warn { border-color: var(--ew-warn); }
  .mini.warn b { color: var(--ew-warn); }
  .mini.buy b { color: var(--ew-buy); }
  .mini.sell b { color: var(--ew-sell); }

  /* panels */
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 14px; }
  .panel { display: grid; align-content: start; gap: 10px; padding: 14px; border-radius: 16px; background: var(--ew-surface); min-width: 0; }
  .panel.wide { grid-column: 1 / -1; }
  .panel-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 12px; }
  .panel-head h3 { margin: 0; font-size: 1em; font-weight: 600; }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: .75em; color: var(--secondary-text-color); }
  .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
  .legend i.buy { background: var(--ew-buy); }
  .legend i.sell { background: var(--ew-sell); }
  .legend i.depo { background: var(--ew-depo); }
  .legend i.fee { background: var(--ew-fee); }
  .legend i.cost { background: var(--ew-buy); }
  .legend i.net { height: 3px; border-radius: 2px; background: var(--primary-text-color); vertical-align: 2px; }
  .legend i.aktywny { background: var(--ew-depo); }
  .legend i.wygasa_wkrotce { background: var(--ew-warn); }
  .legend i.used { background: var(--ew-line); }
  .legend i.dist { background: var(--ew-night); }
  .legend i.sale { background: var(--ew-day); }
  .chart { width: 100%; min-height: 60px; }
  .chart svg { display: block; overflow: visible; }
  .placeholder { padding: 40px 0; text-align: center; color: var(--secondary-text-color); font-size: .9em; }

  /* svg */
  line.grid { stroke: var(--ew-line); stroke-width: 1; }
  line.grid.v { stroke-dasharray: 2 4; }
  line.grid.zero { stroke: var(--secondary-text-color); opacity: .6; }
  text.ax { font-size: 10.5px; fill: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
  text.val { font-size: 10px; font-weight: 600; fill: var(--primary-text-color); }
  .hit { fill: transparent; }
  g:hover > .hit, rect.hit:hover { fill: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
  .line { fill: none; stroke-width: 2.2; stroke-linejoin: round; stroke-linecap: round; }
  .line.depo { stroke: var(--ew-depo); stroke-width: 2.6; }
  .line.net { stroke: var(--primary-text-color); stroke-width: 1.6; opacity: .75; }
  .net-dot { fill: var(--card-background-color, #fff); stroke: var(--primary-text-color); stroke-width: 1.5; opacity: .85; pointer-events: none; }
  .end-dot { fill: var(--ew-depo); stroke: var(--card-background-color, #fff); stroke-width: 2; }
  .area-depo { fill: url(#gDepo); }
  .bar { pointer-events: none; }
  .bar.buy { fill: var(--ew-buy); }
  .bar.sell { fill: var(--ew-sell); }
  .bar.depo { fill: var(--ew-depo); }
  .bar.uncovered { fill: var(--ew-warn); }
  .bar.inv { fill: var(--ew-fee); }
  text.val.depo-val { fill: var(--ew-depo); }
  text.val.muted-val { fill: var(--secondary-text-color); }
  .inv-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-top: 10px; }
  .depo-txt { color: var(--ew-depo); }
  .good-txt { color: var(--ew-sell); }
  .blk-init { fill: var(--ew-line); pointer-events: none; }
  .blk-rem { fill: var(--ew-depo); pointer-events: none; }
  .blk-rem.wygasa_wkrotce { fill: var(--ew-warn); }
  .blk-rem.przepadl { fill: var(--ew-buy); }

  /* period */
  .tabs { display: flex; gap: 4px; background: var(--ew-line); border-radius: 11px; padding: 3px; }
  .tab { flex: 1; text-align: center; padding: 6px 0; border-radius: 8px; color: var(--secondary-text-color); font-size: .88em; }
  .tab.active { background: var(--card-background-color, #fff); color: var(--primary-text-color); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,.14); }
  .period-body { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: center; }
  .donut-paid { fill: none; stroke: var(--ew-buy); stroke-width: 12; opacity: .85; }
  .donut-depo { fill: none; stroke: var(--ew-depo); stroke-width: 12; transition: stroke-dasharray .6s; }
  .donut-num { font-size: 20px; font-weight: 700; text-anchor: middle; fill: var(--primary-text-color); }
  .donut-unit { font-size: 8px; text-anchor: middle; fill: var(--secondary-text-color); }
  .kpis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .kpi { display: grid; gap: 1px; padding: 8px 10px; border-radius: 12px; background: var(--card-background-color, #fff); border-left: 4px solid var(--ew-line); min-width: 0; }
  .kpi .label { font-size: .74em; color: var(--secondary-text-color); }
  .kpi .value { font-size: 1.15em; font-weight: 700; white-space: nowrap; }
  .kpi .sub { font-size: .72em; color: var(--secondary-text-color); }
  .kpi.cost { border-left-color: var(--ew-buy); }
  .kpi.depo { border-left-color: var(--ew-depo); }
  .kpi.depo .value { color: var(--ew-depo); }
  .kpi.paid { border-left-color: var(--ew-fee); }
  .kpi.rev { border-left-color: var(--ew-sell); }
  .kpi.rev .value { color: var(--ew-sell); }
  .kpi.bal { grid-column: 1 / -1; }
  .kpi.bal.pos { border-left-color: var(--ew-sell); }
  .kpi.bal.pos .value { color: var(--ew-sell); }
  .kpi.bal.neg { border-left-color: var(--ew-buy); }
  .kpi.bal.neg .value { color: var(--ew-buy); }

  /* horizontal bars (invoice, tariff) */
  .hbar { display: flex; height: 22px; border-radius: 7px; overflow: hidden; background: var(--ew-line); }
  .seg { display: block; height: 100%; transition: width .5s; }
  .seg.fee { background: var(--ew-fee); }
  .seg.cost { background: var(--ew-buy); }
  .seg.depo { background: var(--ew-depo); }
  .seg.dist { background: var(--ew-night); }
  .seg.sale { background: var(--ew-day); }
  .seg.hatch { background: repeating-linear-gradient(-45deg, var(--ew-depo) 0 5px, color-mix(in srgb, var(--ew-depo) 45%, transparent) 5px 10px); }
  .inv-row { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 10px; align-items: center; }
  .inv-label { display: grid; }
  .inv-label span { font-size: .78em; color: var(--secondary-text-color); }
  .inv-label b { font-size: 1.15em; }
  .inv-label b.good { color: var(--ew-depo); }
  .inv-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .pill { padding: 3px 10px; border-radius: 999px; font-size: .8em; font-weight: 600; }
  .pill.depo { background: color-mix(in srgb, var(--ew-depo) 18%, transparent); color: var(--ew-depo); }
  .zone-split { display: flex; width: 90px; height: 8px; border-radius: 4px; overflow: hidden; }
  .zone-split .day { background: var(--ew-day); }
  .zone-split .night { background: var(--ew-night); }
  .g12-row { display: grid; grid-template-columns: 70px minmax(0, 1fr) auto; gap: 10px; align-items: center; }
  .g12-label { font-size: .88em; white-space: nowrap; }
  .g12-sum { font-size: .9em; white-space: nowrap; }
  .g12-fixed { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }

  /* tooltip */
  .tip {
    position: absolute; z-index: 10; pointer-events: none; max-width: 260px;
    padding: 7px 10px; border-radius: 9px; font-size: .78em; line-height: 1.45;
    background: color-mix(in srgb, var(--primary-text-color, #212121) 92%, transparent);
    color: var(--card-background-color, #fff); box-shadow: 0 4px 14px rgba(0,0,0,.25); white-space: nowrap;
  }
  .empty { color: var(--secondary-text-color); }

  @media (max-width: 900px) {
    .hero { grid-template-columns: 1fr 1fr; }
    .hero-main { grid-column: 1 / -1; }
  }
  @media (max-width: 520px) {
    .hero { grid-template-columns: 1fr; padding: 14px; }
    .hero-main .big { font-size: 2em; }
    .grid { grid-template-columns: minmax(0, 1fr); }
    .period-body { grid-template-columns: 1fr; justify-items: center; }
    .kpis { width: 100%; }
    .inv-row { grid-template-columns: 100px minmax(0, 1fr); }
  }
`;

if (!customElements.get("energy-wallet-dashboard-card")) {
  customElements.define("energy-wallet-dashboard-card", EnergyWalletDashboardCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "energy-wallet-dashboard-card",
    name: "Energy Wallet – dashboard",
    description: "Full overview: costs, revenue, net-billing deposit, invoice, tariff and charts",
    preview: false,
  });
  console.info(`%c ENERGY-WALLET-DASHBOARD %c ${DASH_VERSION} `, "background:#7c66dc;color:#fff", "background:#333;color:#fff");
}
