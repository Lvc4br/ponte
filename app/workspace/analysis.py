"""Pure helpers for engineering analysis filters and descriptive indicators.

These functions intentionally do not depend on Qt so the calculation rules can be
verified independently from the desktop interface.
"""
from __future__ import annotations


def parse_analysis_number(value):
    """Parse stored numeric values, accepting Brazilian decimal notation."""
    if value is None or isinstance(value, bool) or str(value).strip() in ("", "—", "-"):
        return None
    raw = str(value).strip().replace(" ", "")
    try:
        if "," in raw and "." in raw:
            raw = raw.replace(".", "").replace(",", ".")
        else:
            raw = raw.replace(",", ".")
        return float(raw)
    except (TypeError, ValueError):
        return None


def filter_analysis_records(records, ranges=(), search="", work_types=None, selected_type=None):
    """Apply all active numeric ranges, text search and optional OAE classification.

    Each range is (field_name, minimum, maximum); either bound may be None.
    Missing/non-numeric values do not match an active range.
    """
    work_types = work_types or {}
    needle = str(search or "").strip().casefold()
    selected = []
    for record in records:
        values = record.get("values") or {}
        keep = True
        for field_name, minimum, maximum in ranges:
            number = parse_analysis_number(values.get(field_name))
            if number is None:
                keep = False
                break
            if minimum is not None and number < minimum:
                keep = False
                break
            if maximum is not None and number > maximum:
                keep = False
                break
        if keep and needle:
            haystack = " ".join(str(value) for value in values.values() if value is not None)
            keep = needle in haystack.casefold()
        if keep and selected_type:
            keep = work_types.get(record.get("id")) == selected_type
        if keep:
            selected.append(record)
    return selected


# Fixed project catalog; imported records never define indicator values.
ENGINEERING_INDICATORS = (
    ("Paf", "kg/m\u00b2", "Paf_kg_m2"),
    ("Pap", "kg/m\u00b2", "Pap_kg_m2"),
    ("Ecm*", "m\u00b3/m\u00b2", "em_m3_m2"),
    ("Af", "m\u00b2/m\u00b2", "Af_m2_m2"),
    ("A\u00e7o total indicativo", "kg/m\u00b2", "a\u00e7o_total_indicativo_kg_m2"),
    ("A\u00e7o total indicativo", "kg/m\u00b3", "a\u00e7o_total_indicativo_kg_m3"),
)
