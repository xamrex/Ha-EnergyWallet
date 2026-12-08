"""End-to-end tests for the deposit FIFO / G12 / kWh-remaining sensors and services.

Uses its OWN config fixture (BASE) matching the *current* config_flow.py schema -
tests/test_integration.py predates that schema (seller/tariff_group/dso/... fields that
no longer exist anywhere in const.py/config_flow.py) and was already stale before this
migration; this file does not build on it. See the plan's "Sandbox test-execution
constraint" section - these tests could not be executed in the agent's sandbox (no
network to install pytest-homeassistant-custom-component) and must be run for real via
`pytest tests/test_deposit_integration.py -v` on a machine with requirements_test.txt
installed, or in CI.
"""

from datetime import timedelta

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from custom_components.energy_wallet.const import DOMAIN
from custom_components.energy_wallet.pse import PSE_RCE_URL

IMP = "sensor.deye_inverter_totalenergybuy"
EXP = "sensor.deye_inverter_totalenergysell"
SELL = "sensor.fake_sell_price"
ATTRS = {"unit_of_measurement": "kWh", "state_class": "total", "device_class": "energy"}

BASE = {
    "import_entity": IMP,
    "export_entity": EXP,
    "peak_hours": "6:00-13:00,15:00-22:00",
    "offpeak_hours": "13:00-15:00,22:00-6:00",
    "price_peak": 0.9,
    "price_offpeak": 0.6,
    "price_peak_depo": 0.3,
    "price_offpeak_depo": 0.2,
    "sell_price_entity": SELL,
    "monthly_fee": 20.0,
}


def value(hass: HomeAssistant, entry: MockConfigEntry, key: str):
    entity_id = er.async_get(hass).async_get_entity_id("sensor", DOMAIN, f"{entry.entry_id}_{key}")
    return hass.states.get(entity_id)


@pytest.fixture
async def setup_states(hass: HomeAssistant):
    await hass.config.async_set_time_zone("Europe/Warsaw")
    hass.states.async_set(IMP, "16.5", {**ATTRS, "friendly_name": "Deye Inverter TotalEnergyBuy"})
    hass.states.async_set(EXP, "0.2", {**ATTRS, "friendly_name": "Deye Inverter TotalEnergySell"})
    hass.states.async_set(SELL, "0.4", {"friendly_name": "Fake Sell Price"})


async def _setup_entry(hass: HomeAssistant, aioclient_mock, data: dict) -> MockConfigEntry:
    aioclient_mock.get(PSE_RCE_URL, json={"value": []})
    entry = MockConfigEntry(domain=DOMAIN, data=data, title="Energy Wallet")
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_deposit_sensors_reflect_manual_month(hass: HomeAssistant, setup_states, aioclient_mock) -> None:
    entry = await _setup_entry(hass, aioclient_mock, BASE)

    manager = entry.runtime_data
    manager.set_deposit_starting_block("2025-12", 100.0)
    manager.set_deposit_month("2026-01", export=5.40, import_=5.40)
    manager.set_deposit_month("2026-06", export=500.0, import_=0.0)
    manager.set_deposit_month("2026-07", export=0.0, import_=30.0)
    await hass.async_block_till_done()

    # Verified against Wallet.deposit_buckets() directly (see the plan's pure-logic harness):
    # buckets end up [2025-12: 64.6, 2026-01: 5.4, 2026-06: 500.0] -> total 570.0.
    expected_total = 570.0
    blocks = value(hass, entry, "deposit_blocks")
    assert blocks.attributes["suma_pozostalo"] == pytest.approx(expected_total)
    oldest = value(hass, entry, "deposit_oldest_block")
    assert oldest.attributes["pochodzenie"] == "2025-12"
    actual = value(hass, entry, "deposit_actual_balance")
    assert float(actual.state) == pytest.approx(expected_total)


async def test_g12_and_kwh_remaining_sensors(hass: HomeAssistant, setup_states, aioclient_mock) -> None:
    data = {**BASE, "g12_distribution_fixed": 34.33, "g12_sale_day": 0.6221, "g12_sale_night": 0.4716}
    entry = await _setup_entry(hass, aioclient_mock, data)

    assert float(value(hass, entry, "g12_distribution_fixed").state) == pytest.approx(34.33)
    assert float(value(hass, entry, "g12_sale_fixed").state) == pytest.approx(0.0)  # default when omitted

    entry.runtime_data.set_deposit_month("2026-01", export=62.21, import_=0.0)
    await hass.async_block_till_done()
    # deposit_actual_balance() is 62.21 (one untouched bucket, no consumption) - both prices are
    # configured in `data` above, so both kWh sensors must compute, not read as "unknown".
    kwh_day = value(hass, entry, "deposit_kwh_remaining_day")
    assert float(kwh_day.state) == pytest.approx(round(62.21 / 0.6221, 1))  # == 100.0
    kwh_night = value(hass, entry, "deposit_kwh_remaining_night")
    assert float(kwh_night.state) == pytest.approx(round(62.21 / 0.4716, 1))  # == 131.9


async def test_kwh_remaining_is_none_without_price(hass: HomeAssistant, setup_states, aioclient_mock) -> None:
    entry = await _setup_entry(hass, aioclient_mock, BASE)  # no g12_sale_day/night -> default 0
    assert value(hass, entry, "deposit_kwh_remaining_day").state == "unknown"


async def test_set_deposit_month_service_updates_sensor(hass: HomeAssistant, setup_states, aioclient_mock) -> None:
    entry = await _setup_entry(hass, aioclient_mock, BASE)

    await hass.services.async_call(
        DOMAIN, "set_deposit_month", {"month": "2026-06", "export": 544.39, "import": 0.0}, blocking=True
    )
    await hass.async_block_till_done()
    blocks = value(hass, entry, "deposit_blocks")
    assert blocks.attributes["suma_pozostalo"] == pytest.approx(544.39)

    with pytest.raises(Exception):
        await hass.services.async_call(DOMAIN, "set_deposit_month", {"month": "2026-07"}, blocking=True)


async def test_set_deposit_starting_block_service(hass: HomeAssistant, setup_states, aioclient_mock) -> None:
    entry = await _setup_entry(hass, aioclient_mock, BASE)

    await hass.services.async_call(
        DOMAIN, "set_deposit_starting_block", {"origin": "2025-12", "amount": 787.32}, blocking=True
    )
    await hass.async_block_till_done()
    actual = value(hass, entry, "deposit_actual_balance")
    assert float(actual.state) == pytest.approx(787.32)


async def test_purchase_cost_today_with_deposit_caps_at_available_balance(
    hass: HomeAssistant, setup_states, aioclient_mock
) -> None:
    """Regression test for the FIFO-vs-invoice price mismatch: the credit applied here must use
    price_peak_depo/price_offpeak_depo (energy only), never the full price_peak/price_offpeak
    (energy+distribution) that purchase_cost_today itself is priced at. Computes the expected
    credit from the actual imp_peak/imp_offpeak split rather than hardcoding a zone, so the
    assertion holds regardless of what time of day the test happens to run."""
    entry = await _setup_entry(hass, aioclient_mock, BASE)
    manager = entry.runtime_data

    # Seed a starting block small enough to be only partially able to cover today's credit,
    # so this also exercises the "available before today" cap, not just the full-credit case.
    manager.set_deposit_starting_block("2025-10", 1.0)
    await hass.async_block_till_done()

    hass.states.async_set(IMP, "17.5", {**ATTRS, "friendly_name": "Deye Inverter TotalEnergyBuy"})
    await hass.async_block_till_done()

    today = manager.summary("today")
    full_credit = (
        today.get("imp_peak", 0.0) * manager.prices.price_peak_depo
        + today.get("imp_offpeak", 0.0) * manager.prices.price_offpeak_depo
    )
    applied = min(full_credit, 1.0)  # capped at the 1.0 zl starting block
    expected = round(today["cost"] - applied, 2)

    paid = value(hass, entry, "purchase_cost_today_with_deposit")
    assert float(paid.state) == pytest.approx(expected)
    assert paid.attributes["deposit_available_before_today"] == pytest.approx(1.0)


async def test_purchase_cost_month_with_deposit_reads_ledger_cap(
    hass: HomeAssistant, setup_states, aioclient_mock
) -> None:
    """purchase_cost_month_with_deposit must read the FIFO ledger's own 'pobor'/'niepokryte'
    for the current month rather than re-deriving/duplicating the cap logic - so it is
    correct by construction whenever deposit_buckets() is."""
    entry = await _setup_entry(hass, aioclient_mock, BASE)
    manager = entry.runtime_data

    manager.set_deposit_starting_block("2025-10", 1.0)
    await hass.async_block_till_done()

    hass.states.async_set(IMP, "17.5", {**ATTRS, "friendly_name": "Deye Inverter TotalEnergyBuy"})
    await hass.async_block_till_done()

    month_key = dt_util.now().date().isoformat()[:7]
    _buckets, ledger = manager.deposit_buckets()
    [this_month] = [e for e in ledger if e["miesiac"] == month_key]
    applied = this_month["pobor"] - this_month["niepokryte"]
    assert applied == pytest.approx(min(this_month["pobor"], 1.0))  # capped at the 1.0 zl block

    month_cost = manager.summary("month")["cost"]
    month_sensor = value(hass, entry, "purchase_cost_month_with_deposit")
    assert float(month_sensor.state) == pytest.approx(round(month_cost - applied, 2))


async def test_purchase_cost_year_with_deposit_sums_across_months(
    hass: HomeAssistant, setup_states, aioclient_mock
) -> None:
    """purchase_cost_year_with_deposit sums the ledger's applied (pobor - niepokryte) across
    every month in the current year - one month fully self-covered, one left fully uncovered
    once the deposit built up by the first is exhausted."""
    entry = await _setup_entry(hass, aioclient_mock, BASE)
    manager = entry.runtime_data

    manager.set_deposit_month("2026-03", export=40.0, import_=40.0)  # fully self-covered
    manager.set_deposit_month("2026-05", export=0.0, import_=15.0)   # nothing left -> uncovered
    await hass.async_block_till_done()

    _buckets, ledger = manager.deposit_buckets()
    applied = round(sum(e["pobor"] - e["niepokryte"] for e in ledger if e["miesiac"].startswith("2026")), 2)
    assert applied == pytest.approx(40.0)

    year_cost = manager.summary("year")["cost"]
    year_sensor = value(hass, entry, "purchase_cost_year_with_deposit")
    assert float(year_sensor.state) == pytest.approx(round(year_cost - applied, 2))


async def test_purchase_cost_total_with_deposit_sums_all_ledger_entries(
    hass: HomeAssistant, setup_states, aioclient_mock
) -> None:
    """purchase_cost_total_with_deposit must include every ledger entry ever (an empty prefix
    matches everything), unlike purchase_cost_year_with_deposit which only sums the current
    year - proven here with a month from a prior year that only the total picks up."""
    entry = await _setup_entry(hass, aioclient_mock, BASE)
    manager = entry.runtime_data

    manager.set_deposit_month("2025-11", export=10.0, import_=10.0)  # a prior-year month
    manager.set_deposit_month("2026-03", export=40.0, import_=40.0)
    manager.set_deposit_month("2026-05", export=0.0, import_=15.0)
    await hass.async_block_till_done()

    _buckets, ledger = manager.deposit_buckets()
    applied_total = round(sum(e["pobor"] - e["niepokryte"] for e in ledger), 2)
    applied_2026 = round(sum(e["pobor"] - e["niepokryte"] for e in ledger if e["miesiac"].startswith("2026")), 2)
    assert applied_total > applied_2026  # the 2025-11 month is only in the all-time total

    total_cost = manager.lifetime()["cost"]
    total_sensor = value(hass, entry, "purchase_cost_total_with_deposit")
    assert float(total_sensor.state) == pytest.approx(round(total_cost - applied_total, 2))


async def test_deposit_used_sensors_equal_cost_difference(
    hass: HomeAssistant, setup_states, aioclient_mock
) -> None:
    """deposit_used_X must always equal purchase_cost_X - purchase_cost_X_with_deposit (e.g.
    purchase_cost_today=19.32, purchase_cost_today_with_deposit=4.16 -> deposit_used_today must
    be exactly 15.16) - checked across all four periods against the same seeded data."""
    entry = await _setup_entry(hass, aioclient_mock, BASE)
    manager = entry.runtime_data

    manager.set_deposit_starting_block("2025-10", 1.0)
    manager.set_deposit_month("2025-11", export=10.0, import_=10.0)
    manager.set_deposit_month("2026-03", export=40.0, import_=40.0)
    manager.set_deposit_month("2026-05", export=0.0, import_=15.0)
    await hass.async_block_till_done()

    hass.states.async_set(IMP, "17.5", {**ATTRS, "friendly_name": "Deye Inverter TotalEnergyBuy"})
    await hass.async_block_till_done()

    periods = (
        ("deposit_used_today", "purchase_cost_today", "purchase_cost_today_with_deposit"),
        ("deposit_used_month", "purchase_cost_month", "purchase_cost_month_with_deposit"),
        ("deposit_used_year", "purchase_cost_year", "purchase_cost_year_with_deposit"),
        ("deposit_used_total", "purchase_cost_total", "purchase_cost_total_with_deposit"),
    )
    for used_key, no_depo_key, with_depo_key in periods:
        used = float(value(hass, entry, used_key).state)
        no_depo = float(value(hass, entry, no_depo_key).state)
        with_depo = float(value(hass, entry, with_depo_key).state)
        assert used == pytest.approx(round(no_depo - with_depo, 2)), used_key


async def test_purchase_cost_total_with_deposit_never_shows_a_retroactive_drop(
    hass: HomeAssistant, setup_states, aioclient_mock
) -> None:
    """A later, bigger retroactive deposit correction can legitimately *lower* the raw
    (cost - deposit_used_total) value - e.g. a month closed out with more real deposit usage
    than the live FIFO sim had assumed. That must never show up as a visible drop on this
    lifetime/cumulative sensor: the drop is absorbed into a persisted offset and the sensor
    keeps climbing from wherever it last stood, unlike the today/month/year siblings which are
    deliberately left unsmoothed (they're meant to reset at their own period boundary)."""
    entry = await _setup_entry(hass, aioclient_mock, BASE)
    manager = entry.runtime_data

    manager.set_deposit_month("2026-01", export=0.0, import_=5.0)
    await hass.async_block_till_done()
    before = manager.purchase_cost_total_with_deposit()
    sensor_before = float(value(hass, entry, "purchase_cost_total_with_deposit").state)
    assert sensor_before == pytest.approx(before)

    # A big correction that increases deposit_used_total far more than before - the raw
    # cost-minus-used value would otherwise drop sharply.
    manager.set_deposit_month("2026-01", export=0.0, import_=500.0)
    await hass.async_block_till_done()
    raw_after = round(manager.lifetime()["cost"] - manager.deposit_used_total(), 2)
    assert raw_after < before  # confirms the scenario actually exercises a real drop

    shown_after = manager.purchase_cost_total_with_deposit()
    assert shown_after >= before  # never visibly drops
    assert shown_after == pytest.approx(before)  # whole drop absorbed, display holds steady

    sensor_after = value(hass, entry, "purchase_cost_total_with_deposit")
    assert float(sensor_after.state) == pytest.approx(before)
    assert float(sensor_after.attributes["smoothing_offset"]) == pytest.approx(before - raw_after)

    # Forward growth (e.g. new meter readings) should show through normally from here on,
    # offset by the same fixed amount absorbed above - not frozen, not re-absorbing again.
    hass.states.async_set(IMP, "17.5", {**ATTRS, "friendly_name": "Deye Inverter TotalEnergyBuy"})
    await hass.async_block_till_done()
    grown = manager.purchase_cost_total_with_deposit()
    assert grown > shown_after
