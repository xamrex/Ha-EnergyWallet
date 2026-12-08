"""Energy accounting: meter deltas, 15-minute settlement, period summaries.

Kept free of Home Assistant imports so it can be unit tested on its own.
Energy is attributed to the 15-minute slot in which the meter moved and
priced once the price for that slot is known.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime, timedelta, timezone
from typing import Any

from . import deposit as _deposit

IMPORT = "import"
EXPORT = "export"

SLOT_SECONDS = 15 * 60
PENDING_MAX_AGE = timedelta(days=3)

PriceFn = Callable[[datetime], float | None]
ZoneFn = Callable[[datetime], str]


def slot_start(ts: datetime) -> int:
    """UTC epoch seconds of the 15-minute slot containing ``ts``."""
    epoch = int(ts.timestamp())
    return epoch - epoch % SLOT_SECONDS


def _empty_day() -> dict[str, float]:
    return {
        "imp": 0.0, "exp": 0.0, "cost": 0.0, "rev": 0.0,
        "imp_unpriced": 0.0, "exp_unpriced": 0.0,
        "imp_peak": 0.0, "imp_offpeak": 0.0,
    }


class Wallet:
    """Persistent accumulator for one grid connection."""

    def __init__(self, data: dict[str, Any] | None = None, retention_days: int = 800) -> None:
        data = data or {}
        self.days: dict[str, dict[str, float]] = data.get("days", {})
        self.pending: dict[str, dict[str, Any]] = data.get("pending", {})
        self.meters: dict[str, dict[str, Any]] = data.get("meters", {})
        self.totals: dict[str, float] = data.get("totals", {"cost": 0.0, "rev": 0.0, "imp": 0.0, "exp": 0.0})
        self.rce_daily_mean: dict[str, float] = data.get("rce_daily_mean", {})
        self.rcem_override: dict[str, float] = data.get("rcem_override", {})
        self.balance_year_override: dict[str, float] = data.get("balance_year_override", {})
        self.deposit_history: dict[str, dict[str, float]] = data.get("deposit_history", {})
        self.deposit_start_block: dict[str, Any] | None = data.get("deposit_start_block")
        self.display_counters: dict[str, dict[str, float]] = data.get("display_counters", {})
        self.retention_days = retention_days

    def as_dict(self) -> dict[str, Any]:
        return {
            "days": self.days,
            "pending": self.pending,
            "meters": self.meters,
            "totals": self.totals,
            "rce_daily_mean": self.rce_daily_mean,
            "rcem_override": self.rcem_override,
            "balance_year_override": self.balance_year_override,
            "deposit_history": self.deposit_history,
            "deposit_start_block": self.deposit_start_block,
            "display_counters": self.display_counters,
        }

    def ingest_reading(
        self,
        kind: str,
        value_kwh: float,
        ts: datetime,
        resets_allowed: bool,
        max_power_kw: float,
    ) -> tuple[float, bool]:
        """Feed a cumulative meter reading; return (delta kWh, rejected)."""
        meter = self.meters.get(kind)
        iso = ts.isoformat()
        if meter is None:
            self.meters[kind] = {"last": value_kwh, "high": value_kwh, "ts": iso}
            return 0.0, False

        last, high = meter["last"], meter["high"]
        if resets_allowed:
            delta = value_kwh if value_kwh < last else value_kwh - last
            high = value_kwh
        else:
            delta = max(0.0, value_kwh - high)
            high = max(high, value_kwh)

        hours = max(0.0, (ts - datetime.fromisoformat(meter["ts"])).total_seconds() / 3600)
        cap = max_power_kw * hours + 0.5
        rejected = delta > cap
        if rejected:
            delta = 0.0
            high = value_kwh
        meter.update(last=value_kwh, high=high, ts=iso)
        return delta, rejected

    def add_energy(self, kind: str, kwh: float, ts: datetime, day_key: str, zone: str = "peak") -> None:
        """Record energy in its day and queue it for pricing."""
        if kwh <= 0:
            return
        field = "imp" if kind == IMPORT else "exp"
        day = self.days.setdefault(day_key, _empty_day())
        day[field] += kwh
        self.totals[field] = self.totals.get(field, 0.0) + kwh

        # Track import energy by zone for deposit calculation
        if kind == IMPORT:
            zone_field = f"imp_{zone}"
            day[zone_field] = day.get(zone_field, 0.0) + kwh

        slot = self.pending.setdefault(str(slot_start(ts)), {"day": day_key, "imp": 0.0, "exp": 0.0, "zone": zone})
        slot[field] += kwh

    def settle(self, cost_fn: PriceFn, rev_fn: PriceFn, now: datetime) -> bool:
        """Price queued slots whose prices are known; return True if any changed."""
        changed = False
        for key in list(self.pending):
            slot = self.pending[key]
            start = datetime.fromtimestamp(int(key), tz=timezone.utc)
            day = self.days.setdefault(slot["day"], _empty_day())
            expired = now - start > PENDING_MAX_AGE

            for field, money, fn in (("imp", "cost", cost_fn), ("exp", "rev", rev_fn)):
                kwh = slot[field]
                if kwh <= 0:
                    continue
                price = fn(start)
                if price is not None:
                    day[money] += kwh * price
                    self.totals[money] = self.totals.get(money, 0.0) + kwh * price
                elif expired:
                    day[f"{field}_unpriced"] += kwh
                else:
                    continue
                slot[field] = 0.0
                changed = True

            if slot["imp"] <= 0 and slot["exp"] <= 0:
                del self.pending[key]
        return changed

    def record_rce_day(self, day_key: str, mean_rce: float) -> None:
        self.rce_daily_mean[day_key] = mean_rce

    def rcem(self, month_key: str) -> float | None:
        """RCEm for a month in PLN/kWh: override, else mean of daily RCE means."""
        if month_key in self.rcem_override:
            return self.rcem_override[month_key]
        values = [v for k, v in self.rce_daily_mean.items() if k.startswith(month_key)]
        if not values:
            return None
        return max(0.0, sum(values) / len(values) / 1000)

    def summary(self, prefix: str, sale_mode: str = "rce", multiplier: float = 1.0) -> dict[str, float]:
        """Totals for all days whose key starts with ``prefix``."""
        out = {k: 0.0 for k in ("imp", "exp", "cost", "rev", "imp_unpriced", "exp_unpriced", "imp_peak", "imp_offpeak")}
        for key, day in self.days.items():
            if not key.startswith(prefix):
                continue
            for field in ("imp", "exp", "cost", "imp_unpriced", "exp_unpriced", "imp_peak", "imp_offpeak"):
                out[field] += day.get(field, 0.0)
            if sale_mode == "rcem":
                rcem = self.rcem(key[:7])
                if rcem is None:
                    out["exp_unpriced"] += day.get("exp", 0.0)
                else:
                    out["rev"] += day.get("exp", 0.0) * rcem * multiplier
            else:
                out["rev"] += day.get("rev", 0.0) * multiplier
        out["balance"] = out["rev"] - out["cost"]
        return out

    def set_balance_year_override(self, year: str, value: float) -> None:
        """Set an override for the yearly balance."""
        self.balance_year_override[year] = value

    def clear_balance_year_override(self, year: str) -> None:
        """Clear the yearly balance override."""
        self.balance_year_override.pop(year, None)

    def deposit_events(
        self, price_peak_depo: float, price_offpeak_depo: float, *, exclude_day: str | None = None
    ) -> list[dict[str, Any]]:
        """Monthly export/import events for deposit FIFO: manual corrections (deposit_history)
        win over whatever this month's own tracked days would derive.

        Only the energy/sale portion of what was imported counts as deposit consumption
        (``price_peak_depo``/``price_offpeak_depo``), never the full purchase cost - net-billing
        deposit only ever offsets the energy charge, not the distribution fee bundled into
        ``day["cost"]``.

        ``exclude_day`` skips one specific day (e.g. "today") from the derivation - used to find
        out how much deposit was available *before* that day's own consumption, without double
        counting it as already spent.
        """
        months: dict[str, dict[str, float]] = dict(self.deposit_history)
        derived: dict[str, dict[str, float]] = {}
        for day_key, day in self.days.items():
            if day_key == exclude_day:
                continue
            month = day_key[:7]
            if month in months:
                continue
            bucket = derived.setdefault(month, {"export": 0.0, "import": 0.0})
            bucket["export"] += day.get("rev", 0.0)
            bucket["import"] += (
                day.get("imp_peak", 0.0) * price_peak_depo + day.get("imp_offpeak", 0.0) * price_offpeak_depo
            )
        for month, totals in derived.items():
            months[month] = {"export": round(totals["export"], 2), "import": round(totals["import"], 2)}
        return [{"month": m, **months[m]} for m in sorted(months)]

    def set_deposit_month(
        self, month: str, export: float | None = None, import_: float | None = None, value: float | None = None
    ) -> None:
        """Set/overwrite one month's deposit export+import (manual correction or historical seed)."""
        if value is None and export is None and import_ is None:
            raise ValueError("set_deposit_month needs 'value' or 'export'/'import_'")
        if value is not None and export is None and import_ is None:
            export = round(max(value, 0.0), 2)
            import_ = round(max(-value, 0.0), 2)
        self.deposit_history[month] = {
            "export": round(export or 0.0, 2),
            "import": round(import_ or 0.0, 2),
        }

    def set_deposit_start_block(self, origin: str, amount: float) -> None:
        """Set the one-time starting deposit block for months before any tracked history."""
        self.deposit_start_block = {"origin": origin, "amount": round(amount, 2), "is_estimate": True}

    def deposit_buckets(
        self,
        expiry_months: int,
        today: date,
        price_peak_depo: float,
        price_offpeak_depo: float,
        *,
        exclude_day: str | None = None,
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        """FIFO deposit buckets + ledger, recomputed live from deposit_events()."""
        events = self.deposit_events(price_peak_depo, price_offpeak_depo, exclude_day=exclude_day)
        return _deposit.simulate(self.deposit_start_block, events, expiry_months, today)

    def smoothed_never_decreasing(self, key: str, raw_value: float) -> float:
        """Display a cumulative counter that never visibly drops.

        A retroactive correction (``set_deposit_month``) can legitimately lower a
        "raw" value derived from the FIFO ledger - e.g. a month closed out with a
        bigger real deposit draw increases ``deposit_used_total``, which in turn
        lowers ``purchase_cost_total_with_deposit`` (= cost - used). That's correct
        bookkeeping, but it looks like a bug on a sensor meant to read as an
        ever-growing running total.

        This keeps a persisted ``{last_raw, offset}`` per ``key``. Whenever the new
        ``raw_value`` would be lower than the last one seen, the whole drop is
        absorbed into ``offset`` (which only ever grows), so the displayed value
        (``raw_value + offset``) never decreases and keeps growing from wherever it
        last stood. After a correction, the displayed value is therefore no longer
        exactly "raw_value" - it carries the accumulated smoothing offset from past
        corrections.
        """
        state = self.display_counters.setdefault(key, {"last_raw": raw_value, "offset": 0.0})
        if raw_value < state["last_raw"]:
            state["offset"] = round(state["offset"] + (state["last_raw"] - raw_value), 2)
        state["last_raw"] = raw_value
        return round(raw_value + state["offset"], 2)

    def set_display_counter(self, key: str, raw_value_now: float, target_display: float) -> None:
        """Manually pin a smoothed counter (see ``smoothed_never_decreasing``) so it displays
        ``target_display`` right now, given the true current raw value is ``raw_value_now``.

        For one-time manual continuity fixes - e.g. restoring the pre-drop value after a
        historical correction caused a visible drop *before* this smoothing existed. Future
        calls to ``smoothed_never_decreasing`` keep growing from ``target_display`` onward.
        """
        self.display_counters[key] = {
            "last_raw": raw_value_now,
            "offset": round(target_display - raw_value_now, 2),
        }

    def prune(self, today_key: str) -> None:
        """Drop days and RCE means older than the retention window."""
        cutoff = (datetime.fromisoformat(today_key) - timedelta(days=self.retention_days)).date().isoformat()
        for store in (self.days, self.rce_daily_mean):
            for key in [k for k in store if k < cutoff]:
                del store[key]
