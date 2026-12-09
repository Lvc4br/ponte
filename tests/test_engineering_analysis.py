import pytest

from app.workspace.analysis import (
    ENGINEERING_INDICATORS,
    filter_analysis_records,
    parse_analysis_number,
)

@pytest.fixture
def records():
    return [
        {"id": 1, "values": {"obra": "OAE-01", "Paf_kg_m2": "10,0", "comprimento_m": 100}},
        {"id": 2, "values": {"obra": "OAE-02", "Paf_kg_m2": 20, "comprimento_m": 200}},
        {"id": 3, "values": {"obra": "OAE-03", "Paf_kg_m2": None, "comprimento_m": 300}},
        {"id": 4, "values": {"obra": "OAE-04", "Paf_kg_m2": 40, "comprimento_m": None}},
    ]

def test_parse_analysis_number_accepts_brazilian_and_international_formats():
    assert parse_analysis_number("1.234,56") == pytest.approx(1234.56)
    assert parse_analysis_number("12,5") == pytest.approx(12.5)
    assert parse_analysis_number("12.5") == pytest.approx(12.5)
    assert parse_analysis_number(None) is None
    assert parse_analysis_number("—") is None
    assert parse_analysis_number(True) is None

def test_filter_by_only_maximum_value(records):
    selected = filter_analysis_records(records, ranges=[("comprimento_m", None, 200)])
    assert [record["id"] for record in selected] == [1, 2]

def test_filter_by_only_minimum_value(records):
    selected = filter_analysis_records(records, ranges=[("comprimento_m", 200, None)])
    assert [record["id"] for record in selected] == [2, 3]

def test_combines_multiple_numeric_ranges(records):
    selected = filter_analysis_records(
        records,
        ranges=[("comprimento_m", 100, 300), ("Paf_kg_m2", 15, 40)],
    )
    assert [record["id"] for record in selected] == [2]

def test_missing_numeric_value_does_not_pass_active_range(records):
    selected = filter_analysis_records(records, ranges=[("comprimento_m", 100, 300)])
    assert [record["id"] for record in selected] == [1, 2, 3]

def test_filter_by_text_and_classification(records):
    work_types = {1: "Viga biapoiada", 2: "Laje", 3: "Viga biapoiada"}
    selected = filter_analysis_records(
        records, search="oae-0", work_types=work_types, selected_type="Viga biapoiada"
    )
    assert [record["id"] for record in selected] == [1, 3]

def test_no_active_filter_returns_all_records(records):
    assert filter_analysis_records(records) == records

def test_engineering_indicators_are_a_fixed_catalog():
    assert ENGINEERING_INDICATORS == (
        ("Paf", "kg/m\u00b2", "Paf_kg_m2"),
        ("Pap", "kg/m\u00b2", "Pap_kg_m2"),
        ("Ecm*", "m\u00b3/m\u00b2", "em_m3_m2"),
        ("Af", "m\u00b2/m\u00b2", "Af_m2_m2"),
        ("A\u00e7o total indicativo", "kg/m\u00b2", "a\u00e7o_total_indicativo_kg_m2"),
        ("A\u00e7o total indicativo", "kg/m\u00b3", "a\u00e7o_total_indicativo_kg_m3"),
    )
