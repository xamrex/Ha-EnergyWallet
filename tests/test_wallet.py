from datetime import datetime, timedelta, timezone

import pytest

from custom_components.energy_wallet.wallet import EXPORT, IMPORT, Wallet, slot_start

T0 = datetime(2026, 10, 14, 10, 7, tzinfo=timezone.utc)


def feed(wallet, kind, value, ts, resets=False):
    delta, rejected = wallet.ingest_reading(kind, value, ts, resets_allowed=resets, max_power_kw=50)
    if delta:
        wallet.add_energy(kind, delta, ts, ts.date().isoformat())
    return delta, rejected


def test_first_reading_is_baseline():
    w = Wallet()
    assert feed(w, IMPORT, 16.5, T0) == (0.0, False)
    assert feed(w, IMPORT, 16.7, T0 + timedelta(minutes=5))[0] == pytest.approx(0.2)


def test_total_glitch_to_zero_is_not_double_counted():
    w = Wallet()
    feed(w, IMPORT, 16.5, T0)
    feed(w, IMPORT, 0.0, T0 + timedelta(minutes=1))
    assert feed(w, IMPORT, 16.6, T0 + timedelta(minutes=2))[0] == pytest.approx(0.1)


def test_total_increasing_reset_counts_new_value():
    w = Wallet()
    feed(w, EXPORT, 5.0, T0, resets=True)
    assert feed(w, EXPORT, 0.3, T0 + timedelta(minutes=10), resets=True)[0] == pytest.approx(0.3)


def test_implausible_jump_is_rejected_and_rebased():
    w = Wallet()
    feed(w, IMPORT, 1.0, T0)
    assert feed(w, IMPORT, 500.0, T0 + timedelta(minutes=1)) == (0.0, True)
    assert feed(w, IMPORT, 500.1, T0 + timedelta(minutes=2))[0] == pytest.approx(0.1)


def test_settle_waits_for_price_then_prices():
    w = Wallet()
    feed(w, EXPORT, 0.0, T0)
    feed(w, EXPORT, 1.0, T0 + timedelta(minutes=5))
    prices = {}

    def rev(start):
        return prices.get(start)

    assert not w.settle(lambda s: 1.0, rev, T0)
    assert w.summary("2026-10-14", "rce")["rev"] == 0
    prices[datetime.fromtimestamp(slot_start(T0), tz=timezone.utc)] = 0.4
    assert w.settle(lambda s: 1.0, rev, T0)
    assert w.summary("2026-10-14", "rce")["rev"] == pytest.approx(0.4)
    assert w.summary("2026-10-14", "rce", multiplier=1.23)["rev"] == pytest.approx(0.492)
    assert not w.pending


def test_unpriced_after_expiry():
    w = Wallet()
    feed(w, IMPORT, 0.0, T0)
    feed(w, IMPORT, 2.0, T0 + timedelta(minutes=5))
    w.settle(lambda s: None, lambda s: None, T0 + timedelta(days=4))
    s = w.summary("2026-10", "rce")
    assert s["imp"] == pytest.approx(2.0)
    assert s["imp_unpriced"] == pytest.approx(2.0)
    assert s["cost"] == 0


def test_summary_balance_and_rcem():
    w = Wallet()
    w.days = {
        "2026-10-01": {"imp": 10, "exp": 4, "cost": 9.0, "rev": 1.0},
        "2026-10-02": {"imp": 5, "exp": 6, "cost": 4.5, "rev": 2.0},
        "2026-09-30": {"imp": 1, "exp": 1, "cost": 1.0, "rev": 0.5},
    }
    month = w.summary("2026-10", "rce")
    assert month["cost"] == pytest.approx(13.5)
    assert month["balance"] == pytest.approx(3.0 - 13.5)
    w.record_rce_day("2026-10-01", 300)
    w.record_rce_day("2026-10-02", 500)
    assert w.rcem("2026-10") == pytest.approx(0.4)
    assert w.summary("2026-10", "rcem")["rev"] == pytest.approx(10 * 0.4)
    w.rcem_override["2026-10"] = 0.25
    assert w.summary("2026-10", "rcem")["rev"] == pytest.approx(2.5)
    year = w.summary("2026", "rcem")
    assert year["exp_unpriced"] == pytest.approx(1)  # no RCEm for September


def test_round_trip_and_prune():
    w = Wallet()
    w.days = {"2023-01-01": {"imp": 1}, "2026-10-14": {"imp": 2}}
    w.prune("2026-10-14")
    assert list(Wallet(w.as_dict()).days) == ["2026-10-14"]


def test_deposit_events_prefers_history_over_derived_days():
    w = Wallet()
    # "cost" is deliberately much larger than the energy-only depo price would give, to prove
    # deposit consumption uses imp_peak/imp_offpeak * price_*_depo, never the full day cost
    # (which also bundles in distribution - see the regression test below for the direct proof).
    w.days = {
        "2026-11-01": {"cost": 50.0, "rev": 1.0, "imp_peak": 4.0, "imp_offpeak": 0.0},
        "2026-11-15": {"cost": 30.0, "rev": 0.5, "imp_peak": 2.0, "imp_offpeak": 1.0},
    }
    w.deposit_history = {"2026-01": {"export": 5.40, "import": 5.40}}
    events = w.deposit_events(price_peak_depo=0.5, price_offpeak_depo=0.3)
    assert events == [
        {"month": "2026-01", "export": 5.40, "import": 5.40},
        {"month": "2026-11", "export": 1.5, "import": 3.3},  # (4+2)*0.5 + 1*0.3 = 3.3
    ]


def test_deposit_events_history_wins_even_if_days_has_same_month():
    w = Wallet()
    w.days = {"2026-11-01": {"cost": 100.0, "rev": 0.0, "imp_peak": 50.0, "imp_offpeak": 0.0}}
    w.deposit_history = {"2026-11": {"export": 1.5, "import": 8.0}}
    assert w.deposit_events(price_peak_depo=0.5, price_offpeak_depo=0.3) == [
        {"month": "2026-11", "export": 1.5, "import": 8.0}
    ]


def test_deposit_events_uses_energy_only_price_not_full_cost():
    # Regression test for the bug report: FIFO deposit consumption must use only the
    # energy/sale portion of the price (price_peak_depo/price_offpeak_depo), never day["cost"]
    # (which also includes the distribution fee - net billing deposit never covers that).
    w = Wallet()
    w.days = {"2026-11-01": {"cost": 1.021, "rev": 0.0, "imp_peak": 1.0, "imp_offpeak": 0.0}}
    events = w.deposit_events(price_peak_depo=0.6221, price_offpeak_depo=0.4716)
    assert events == [{"month": "2026-11", "export": 0.0, "import": 0.62}]  # 1.0 kWh * 0.6221, not 1.021


def test_deposit_events_exclude_day_omits_that_day_from_derivation():
    w = Wallet()
    w.days = {
        "2026-11-01": {"cost": 10.0, "rev": 0.0, "imp_peak": 2.0, "imp_offpeak": 0.0},
        "2026-11-16": {"cost": 10.0, "rev": 0.0, "imp_peak": 3.0, "imp_offpeak": 0.0},
    }
    full = w.deposit_events(price_peak_depo=0.5, price_offpeak_depo=0.3)
    assert full == [{"month": "2026-11", "export": 0.0, "import": 2.5}]  # (2+3)*0.5

    before_today = w.deposit_events(price_peak_depo=0.5, price_offpeak_depo=0.3, exclude_day="2026-11-16")
    assert before_today == [{"month": "2026-11", "export": 0.0, "import": 1.0}]  # 2*0.5 only


def test_set_deposit_month_with_value_splits_into_export_import():
    w = Wallet()
    w.set_deposit_month("2026-08", value=150.0)
    assert w.deposit_history["2026-08"] == {"export": 150.0, "import": 0.0}
    w.set_deposit_month("2026-08", value=-40.0)
    assert w.deposit_history["2026-08"] == {"export": 0.0, "import": 40.0}


def test_set_deposit_month_with_export_import_overwrites_not_accumulates():
    w = Wallet()
    w.set_deposit_month("2026-08", export=10.0, import_=2.0)
    w.set_deposit_month("2026-08", export=20.0, import_=3.0)
    assert w.deposit_history["2026-08"] == {"export": 20.0, "import": 3.0}


def test_set_deposit_month_requires_value_or_export_import():
    w = Wallet()
    try:
        w.set_deposit_month("2026-08")
        assert False, "expected ValueError"
    except ValueError:
        pass


def test_set_deposit_start_block():
    w = Wallet()
    w.set_deposit_start_block("2025-12", 787.32)
    assert w.deposit_start_block == {"origin": "2025-12", "amount": 787.32, "is_estimate": True}


def test_deposit_buckets_combines_history_and_live_month():
    from datetime import date as _date
    w = Wallet()
    w.set_deposit_start_block("2025-12", 100.0)
    # Pure consumption in Jan (no export) so it doesn't open its own bucket - keeps this test
    # focused on precedence + live derivation, not FIFO bucket-opening (already covered in
    # tests/test_deposit.py).
    w.set_deposit_month("2026-01", export=0.0, import_=5.40)
    # "cost" (20.0) is deliberately different from the energy-only depo credit (4.0*0.5=2.0) to
    # prove the FIFO consumption below used the latter, not the former.
    w.days = {"2026-11-05": {"cost": 20.0, "rev": 20.0, "imp_peak": 4.0, "imp_offpeak": 0.0}}
    buckets, ledger = w.deposit_buckets(
        expiry_months=12, today=_date(2026, 11, 16), price_peak_depo=0.5, price_offpeak_depo=0.3
    )
    assert [b["origin"] for b in buckets] == ["2025-12", "2026-11"]
    assert buckets[0]["remaining"] == pytest.approx(100.0 - 5.40 - 2.0)  # drained by both imports
    assert ledger[-1]["miesiac"] == "2026-11"
    assert ledger[-1]["eksport"] == 20.0


def test_deposit_buckets_exclude_day_gives_balance_before_that_day():
    from datetime import date as _date
    w = Wallet()
    w.set_deposit_start_block("2025-12", 100.0)
    w.days = {"2026-11-16": {"cost": 20.0, "rev": 0.0, "imp_peak": 4.0, "imp_offpeak": 0.0}}
    buckets_with_today, _ = w.deposit_buckets(
        expiry_months=12, today=_date(2026, 11, 16), price_peak_depo=0.5, price_offpeak_depo=0.3
    )
    assert buckets_with_today[0]["remaining"] == pytest.approx(98.0)  # 100 - 4*0.5

    buckets_before_today, _ = w.deposit_buckets(
        expiry_months=12, today=_date(2026, 11, 16), price_peak_depo=0.5, price_offpeak_depo=0.3,
        exclude_day="2026-11-16",
    )
    assert buckets_before_today[0]["remaining"] == pytest.approx(100.0)  # today's own usage excluded


def test_smoothed_never_decreasing_passes_through_when_rising():
    w = Wallet()
    assert w.smoothed_never_decreasing("x", 10.0) == pytest.approx(10.0)
    assert w.smoothed_never_decreasing("x", 15.0) == pytest.approx(15.0)
    assert w.smoothed_never_decreasing("x", 15.0) == pytest.approx(15.0)


def test_smoothed_never_decreasing_absorbs_a_drop_into_a_growing_offset():
    w = Wallet()
    w.smoothed_never_decreasing("x", 84.98)
    # A retroactive correction drags the raw value down to -191.62; the displayed value
    # must not drop below 84.98 - the whole decrease is absorbed into the offset.
    shown = w.smoothed_never_decreasing("x", -191.62)
    assert shown == pytest.approx(84.98)
    # From here on, normal forward growth in the raw value should show through directly
    # (offset stays fixed at whatever it absorbed, it does not keep re-adding each call).
    assert w.smoothed_never_decreasing("x", -150.0) == pytest.approx(84.98 + (-150.0 - -191.62))
    assert w.smoothed_never_decreasing("x", -140.0) == pytest.approx(84.98 + (-140.0 - -191.62))


def test_smoothed_never_decreasing_keys_are_independent():
    w = Wallet()
    w.smoothed_never_decreasing("a", 100.0)
    w.smoothed_never_decreasing("b", 5.0)
    assert w.smoothed_never_decreasing("a", 90.0) == pytest.approx(100.0)
    assert w.smoothed_never_decreasing("b", 5.0) == pytest.approx(5.0)


def test_smoothed_never_decreasing_offset_survives_round_trip_through_as_dict():
    w = Wallet()
    w.smoothed_never_decreasing("x", 100.0)
    w.smoothed_never_decreasing("x", 60.0)  # absorbs a 40.0 drop
    restored = Wallet(w.as_dict())
    assert restored.display_counters["x"]["offset"] == pytest.approx(40.0)
    assert restored.smoothed_never_decreasing("x", 70.0) == pytest.approx(70.0 + 40.0)


def test_set_display_counter_pins_display_and_future_reads_grow_from_it():
    w = Wallet()
    w.smoothed_never_decreasing("x", 84.98)
    w.smoothed_never_decreasing("x", -191.62)  # offset absorbs the drop, display stays 84.98

    # Manually pin the display to 276.60 right now, given the raw value is -191.62.
    w.set_display_counter("x", raw_value_now=-191.62, target_display=276.60)
    assert w.smoothed_never_decreasing("x", -191.62) == pytest.approx(276.60)

    # Forward growth in the raw value should show through directly from the new baseline.
    assert w.smoothed_never_decreasing("x", -181.62) == pytest.approx(286.60)
