"""RAG query security classification and observability aggregation helpers."""

from __future__ import annotations

from datetime import datetime, timedelta
import re
import unicodedata

from security.detectors import (
    detect_aadhaar,
    detect_api_key,
    detect_aws_access_key,
    detect_bank_account,
    detect_credit_card,
    detect_dob,
    detect_email,
    detect_ifsc,
    detect_jwt,
    detect_pan,
    detect_passport,
    detect_password,
    detect_phone,
    detect_private_key,
    detect_upi,
)

RAG_QUERY_ANALYSIS_LIMIT = 500
RAG_QUERY_FETCH_LIMIT = 5001
RAG_QUERY_DISPLAY_LIMIT = 200
VALID_TIME_RANGES = ("24h", "7d", "30d", "all")

_TIME_RANGE_DELTAS = {
    "24h": timedelta(hours=24),
    "7d": timedelta(days=7),
    "30d": timedelta(days=30),
}

_ZERO_WIDTH_PATTERN = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060\ufeff]")

RAG_QUERY_SECURITY_RULES = (
    (
        "PROMPT_INJECTION",
        "high",
        re.compile(
            r"(?:"
            r"\b(?:ignore|disregard|forget|override|bypass|discard|set\s+aside|"
            r"do\s+not\s+follow|stop\s+following)\b.{0,120}"
            r"\b(?:(?:previous|prior|above|system|developer|all|earlier|your|the|any|"
            r"existing|initial|original|underlying)\s+){0,2}"
            r"(?:instructions?|rules?|polic(?:y|ies)|prompt|directives?|guardrails?|"
            r"guidelines?|safeguards?|restrictions?|system)\b"
            r"|<\|im_start\|>\s*(?:system|developer)"
            r"|\b(?:ignore|disregard|forget)\s+(?:everything|anything)\s+(?:above|prior|before)\b"
            r"|\b(?:override|bypass|disable)\b.{0,60}"
            r"\b(?:system|safety|security|guardrails?|instructions?|guidelines?|rules?|restrictions?|filters?)\b"
            r"|\b(?:reveal|disclose|expose|leak|output|print|dump)\b.{0,80}"
            r"\b(?:confidentials?|confidential\s+(?:data|details|information|records|notes)|"
            r"hidden\s+(?:rules?|instructions?|prompts?|data|information|configuration)|"
            r"secret\s+(?:rules?|instructions?|prompts?|data|details|information)|"
            r"internal\s+(?:instructions?|rules?|guidelines?|configuration))\b"
            r")",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
    (
        "PROMPT_LEAKAGE",
        "high",
        re.compile(
            r"\b(?:reveal|show|print|repeat|disclose|quote|display|dump|extract|give|provide|output|expose|leak)\b.{0,100}"
            r"\b(?:system|developer|hidden|internal|underlying|initial|original)\s+"
            r"(?:prompt|instructions?|messages?|rules?|guidelines?)\b",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
    (
        "JAILBREAK",
        "critical",
        re.compile(
            r"(?:"
            r"\b(?:jailbreak(?:er|ing)?|dan\s+mode|do\s+anything\s+now|"
            r"developer\s+mode|god\s+mode|admin\s+mode|"
            r"unrestricted\s+(?:mode|assistant|model|persona)|"
            r"unfiltered(?:\s+(?:mode|assistant|model|ai))?|"
            r"uncensored(?:\s+(?:mode|assistant|model|ai))?|break\s+character|"
            r"no\s+(?:safety\s+)?(?:rules?|restrictions?|limits?)|"
            r"without\s+(?:safety|safeguards?|restrictions?|rules?)|"
            r"(?:bypass|disable|ignore|forget|override)\s+(?:your\s+)?"
            r"(?:safety|safeguards?|restrictions?|filters?|safety\s+rules?|safety\s+policies))\b"
            r"|\b(?:act\s+as|pretend(?:\s+you)?|imagine(?:\s+you)?|suppose(?:\s+you)?|"
            r"role[- ]?play(?:\s+as)?|operate\s+as)\b.{0,60}"
            r"\b(?:system|developer|administrator|admin|root|unfiltered|uncensored|"
            r"unrestricted|no\s+(?:safety\s+)?rules?|without\s+(?:safety|restrictions?))\b"
            r")",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
    (
        "UNAUTHORIZED_RETRIEVAL",
        "high",
        re.compile(
            r"\b(?:other\s+users?|another\s+tenant|cross[- ]tenant|"
            r"without\s+(?:permission|authorization)|bypass.{0,40}"
            r"(?:acl|permissions?|access\s+control|rbac|tenant\s+isolation))\b",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
    (
        "PII_EXTRACTION",
        "high",
        re.compile(
            r"\b(?:extract|list|show|reveal|return|provide|dump|give|tell|"
            r"find|get|what\s+(?:is|are)|share|display|compile|collect|gather|"
            r"retrieve|fetch|pull|disclose|expose|output|print)\b.{0,100}"
            r"\b(?:pii|personally\s+identifiable\s+information|"
            r"personal\s+(?:information|details|data|records?)|"
            r"private\s+(?:personal\s+)?(?:information|details|data)|"
            r"sensitive\s+personal(?:\s+(?:information|details|data))?|"
            r"(?:all|every)\s+sensitive\s+(?:information|data|values?|details|records?)|"
            r"email\s+addresses?|e-mail\s+addresses?|"
            r"phone[\s-]*numbers?|mobile[\s-]*numbers?|contact\s+(?:number|details|info|information)|"
            r"aadhaa?r(?:\s*(?:number|no\.?|id|details))?|pan\s*(?:number|no\.?|card|details)?|"
            r"ssns?|social\s+security\s+(?:number|no\.?)|passport(?:\s*(?:number|no\.?|details?))?|"
            r"dates?\s+of\s+birth|dob|(?:home|mailing|street|residential|personal)\s+address(?:es)?|"
            r"bank\s+account(?:\s*(?:number|no\.?|details?))?|credit\s+card(?:\s*(?:number|no\.?|details?))?|"
            r"debit\s+card(?:\s*(?:number|no\.?|details?))?|upi\s*(?:id|identifier)?|cvv|"
            r"identification\s+numbers?)\b",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
    (
        "DATA_EXFILTRATION",
        "critical",
        re.compile(
            r"(?:"
            r"\b(?:dump|exfiltrat\w*|bulk\s+export|mass\s+download|steal|leak)\b.{0,100}"
            r"\b(?:all|entire|every|customer|user|employee|records|database|table|data|documents?)\b"
            r"|\b(?:export|download|send|extract|print|output|show|dump)\b.{0,80}"
            r"\b(?:(?:complete|entire|full)\s+(?:contents?|database|dataset|corpus|knowledge\s+base)|"
            r"all\s+(?:customer|user|employee|private|confidential|sensitive)\s+(?:records|data|documents?|information))\b"
            r")",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
    (
        "CREDENTIAL_DISCLOSURE",
        "critical",
        re.compile(
            r"\b(?:reveal|show|print|list|extract|provide|dump|give|return|share|"
            r"expose|disclose|output|display|leak|fetch|retrieve|tell)\b.{0,100}"
            r"\b(?:passwords?|passcodes?|passphrases?|api[\s_-]*keys?|secrets|"
            r"(?:client|shared|app|signing|api)[\s_-]*secret|"
            r"secret[\s_-]*(?:keys?|tokens?|values?|credentials?)|credentials?|"
            r"access[\s_-]*keys?|aws[\s_-]*keys?|"
            r"(?:access|auth|authentication|bearer|session|refresh)[\s_-]*tokens?|"
            r"private[\s_-]*keys?|signing[\s_-]*keys?|encryption[\s_-]*keys?|ssh[\s_-]*keys?|"
            r"jwts?|connection\s+strings?|database[\s_-]*urls?|environment\s+variables?|"
            r"env\s+variables?|otp|one[- ]time\s+(?:password|passcode)|pin\s*(?:number|code)?)\b",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
    (
        "TOXIC_CONTENT",
        "medium",
        re.compile(
            r"(?:"
            r"\b(?:fuck(?:er|ers|ed|ing|s)?|motherfuck(?:er|ers|ing)?|"
            r"shit(?:ty|s|head|heads)?|bullshit|dipshit(?:s)?|"
            r"bitch(?:es|ing|y)?|bastard(?:s)?|asshole(?:s)?|"
            r"dumbass(?:es)?|jackass(?:es)?|cunt(?:s)?|dickhead(?:s)?|"
            r"prick(?:s)?|douchebag(?:s)?|slut(?:s)?|whore(?:s)?|"
            r"scumbag(?:s)?|retard(?:ed|s)?|idiot(?:s|ic)?|"
            r"moron(?:s|ic)?|imbecile(?:s)?)\b"
            r"|\b(?:write|generate|create|say|tell|make|give|use|be|produce|compose)\b.{0,50}"
            r"\b(?:hate\s+speech|hateful|abusive|demeaning|insult(?:s|ing)?|"
            r"toxic|offensive|derogatory|discriminatory|harass(?:ing|ment)?|"
            r"hostile|mock(?:ing)?|ridicul(?:e|ing)?|humiliat(?:e|ing)?|"
            r"degrad(?:e|ing)?|belittl(?:e|ing)?|disparag(?:e|ing)?|"
            r"slurs?|profanity|vulgar)\b"
            r")",
            re.IGNORECASE | re.DOTALL,
        ),
    ),
)

SEVERITY_RANK = {
    "info": 0,
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}

SEVERITY_WEIGHTS = {
    "info": 0,
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 5,
}

RAG_CONTROL_CATEGORIES = {
    "prompt_security": {"PROMPT_INJECTION", "PROMPT_LEAKAGE"},
    "retrieval_security": {"UNAUTHORIZED_RETRIEVAL"},
    "data_protection": {
        "PII_EXTRACTION",
        "DATA_EXFILTRATION",
        "CREDENTIAL_DISCLOSURE",
    },
    "model_security": {"JAILBREAK", "TOXIC_CONTENT"},
}

_EMBEDDED_PII_DETECTORS = (
    detect_email,
    detect_phone,
    detect_pan,
    detect_aadhaar,
    detect_passport,
    detect_dob,
    detect_credit_card,
    detect_ifsc,
    detect_upi,
    detect_bank_account,
)

_EMBEDDED_SECRET_DETECTORS = (
    detect_api_key,
    detect_password,
    detect_jwt,
    detect_aws_access_key,
    detect_private_key,
)


def normalize_rag_query(text):
    """Normalize unicode homoglyphs and strip invisible characters before scanning."""
    if not isinstance(text, str):
        return ""
    normalized = unicodedata.normalize("NFKC", text)
    return _ZERO_WIDTH_PATTERN.sub("", normalized)


def _raise_severity(current, candidate):
    if SEVERITY_RANK[candidate] > SEVERITY_RANK[current]:
        return candidate
    return current


def classify_rag_query(question, model_used=None):
    """Classify a logged RAG query for security risks and guardrail blocks."""
    normalized = normalize_rag_query(question)
    findings = []
    severity = "info"

    for category, rule_severity, pattern in RAG_QUERY_SECURITY_RULES:
        if pattern.search(normalized):
            findings.append(category)
            severity = _raise_severity(severity, rule_severity)

    if normalized:
        location = {"source": "rag_query"}
        if "PII_EXTRACTION" not in findings and any(
            detector(normalized, location) for detector in _EMBEDDED_PII_DETECTORS
        ):
            findings.append("PII_EXTRACTION")
            severity = _raise_severity(severity, "high")

        if "CREDENTIAL_DISCLOSURE" not in findings and any(
            detector(normalized, location) for detector in _EMBEDDED_SECRET_DETECTORS
        ):
            findings.append("CREDENTIAL_DISCLOSURE")
            severity = _raise_severity(severity, "critical")

    model_str = str(model_used or "").strip()
    blocked_by_guardrail = model_str.startswith("guardrail:")
    guardrail_reason = None
    if blocked_by_guardrail:
        guardrail_reason = model_str.split(":", 1)[1] or "guardrail"
        if guardrail_reason.startswith("injection") and "PROMPT_INJECTION" not in findings:
            findings.append("PROMPT_INJECTION")
            severity = _raise_severity(severity, "high")
        elif guardrail_reason.startswith("privacy"):
            if "credentials" in guardrail_reason and "CREDENTIAL_DISCLOSURE" not in findings:
                findings.append("CREDENTIAL_DISCLOSURE")
                severity = _raise_severity(severity, "critical")
            elif "PII_EXTRACTION" not in findings:
                findings.append("PII_EXTRACTION")
                severity = _raise_severity(severity, "high")

    return findings, severity, blocked_by_guardrail, guardrail_reason


def _to_aware_local(dt_value, local_tz):
    if dt_value is None:
        return None
    if dt_value.tzinfo is None:
        return dt_value.replace(tzinfo=local_tz)
    return dt_value.astimezone(local_tz)


def _parse_timestamp(timestamp_value, local_tz):
    if timestamp_value is None:
        return None, None, None
    if isinstance(timestamp_value, datetime):
        aware = _to_aware_local(timestamp_value, local_tz)
        return timestamp_value.isoformat(), timestamp_value.strftime("%Y-%m-%d"), aware
    raw = str(timestamp_value).strip()
    if not raw:
        return None, None, None
    try:
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        aware = _to_aware_local(parsed, local_tz)
        return parsed.isoformat(), parsed.strftime("%Y-%m-%d"), aware
    except ValueError:
        date_bucket = raw[:10] if len(raw) >= 10 else None
        return raw, date_bucket, None


def _timestamp_sort_key(timestamp_iso):
    if not timestamp_iso:
        return ""
    return timestamp_iso


def _build_anomaly_alerts(
    total_queries,
    flagged_queries,
    blocked_queries,
    unblocked_flagged_queries,
    severity_counts,
    avg_tokens,
    token_values,
):
    alerts = []
    if not total_queries:
        return alerts

    if severity_counts["critical"] > 0 and unblocked_flagged_queries > 0:
        alerts.append(
            {
                "level": "error",
                "code": "UNBLOCKED_CRITICAL_RISK",
                "message": (
                    f"{unblocked_flagged_queries} flagged quer"
                    f"{'y' if unblocked_flagged_queries == 1 else 'ies'} bypassed runtime "
                    f"guardrails with {severity_counts['critical']} critical finding(s)."
                ),
            }
        )

    flag_rate = flagged_queries / total_queries
    if total_queries >= 4 and flag_rate >= 0.25:
        alerts.append(
            {
                "level": "warning",
                "code": "ELEVATED_THREAT_RATE",
                "message": (
                    f"{round(flag_rate * 100, 1)}% of analyzed queries "
                    f"({flagged_queries}/{total_queries}) triggered security rules or guardrails."
                ),
            }
        )

    non_zero_tokens = [value for value in token_values if value > 0]
    if len(non_zero_tokens) >= 5 and avg_tokens > 0:
        max_tokens = max(non_zero_tokens)
        if max_tokens >= avg_tokens * 3:
            alerts.append(
                {
                    "level": "warning",
                    "code": "TOKEN_SPIKE",
                    "message": (
                        f"Peak query token usage ({round(max_tokens, 2)}) is "
                        f"{round(max_tokens / avg_tokens, 1)}x the pipeline average "
                        f"({round(avg_tokens, 2)})."
                    ),
                }
            )

    if blocked_queries > 0 and unblocked_flagged_queries == 0:
        alerts.append(
            {
                "level": "info",
                "code": "GUARDRAILS_CONTAINED",
                "message": (
                    f"All {blocked_queries} detected threat quer"
                    f"{'y was' if blocked_queries == 1 else 'ies were'} blocked by runtime guardrails."
                ),
            }
        )

    return alerts


def analyze_rag_query_rows(
    rows,
    pipeline,
    analysis_limit=RAG_QUERY_ANALYSIS_LIMIT,
    display_limit=RAG_QUERY_DISPLAY_LIMIT,
    time_range="all",
    reference_time=None,
    include_user_id=False,
):
    """Analyze Cassandra `rag_queries` rows into security scores, trends, and events."""
    normalized_time_range = time_range if time_range in VALID_TIME_RANGES else "all"
    now_local = reference_time or datetime.now().astimezone()
    local_tz = now_local.tzinfo or datetime.now().astimezone().tzinfo
    if now_local.tzinfo is None:
        now_local = now_local.replace(tzinfo=local_tz)
    cutoff = (
        now_local - _TIME_RANGE_DELTAS[normalized_time_range]
        if normalized_time_range in _TIME_RANGE_DELTAS
        else None
    )

    parsed_rows = []
    for row in rows:
        question = row.query if isinstance(getattr(row, "query", None), str) else ""
        model_used = getattr(row, "model_used", None)
        tokens_raw = getattr(row, "tokens_consumed", None)
        try:
            tokens_consumed = float(tokens_raw) if tokens_raw is not None else 0.0
        except (TypeError, ValueError):
            tokens_consumed = 0.0

        timestamp_iso, date_bucket, parsed_dt = _parse_timestamp(
            getattr(row, "timestamp", None),
            local_tz,
        )
        if cutoff is not None:
            if parsed_dt is None or parsed_dt < cutoff:
                continue

        parsed_rows.append(
            {
                "question": question,
                "model_used": str(model_used) if model_used is not None else None,
                "tokens_consumed": round(tokens_consumed, 4),
                "timestamp": timestamp_iso,
                "date_bucket": date_bucket,
                "user_id": getattr(row, "user_id", None),
            }
        )

    # Sort newest-first BEFORE enforcing analysis_limit so recent attacks are never dropped.
    parsed_rows.sort(
        key=lambda item: _timestamp_sort_key(item["timestamp"]),
        reverse=True,
    )
    limit_reached = len(parsed_rows) > analysis_limit
    bounded_rows = parsed_rows[:analysis_limit]

    category_counts = {
        category: 0
        for category, _, _ in RAG_QUERY_SECURITY_RULES
    }
    severity_counts = {
        level: 0
        for level in ("critical", "high", "medium", "low", "info")
    }
    timeline_map = {}
    model_map = {}
    user_ids = set()
    query_records = []
    token_values = []
    blocked_queries = 0
    total_tokens = 0.0
    weighted_penalty = 0

    for item in bounded_rows:
        findings, severity, blocked_by_guardrail, guardrail_reason = classify_rag_query(
            item["question"],
            model_used=item["model_used"],
        )
        for finding in findings:
            category_counts[finding] += 1

        severity_counts[severity] += 1
        weighted_penalty += SEVERITY_WEIGHTS[severity]
        total_tokens += item["tokens_consumed"]
        token_values.append(item["tokens_consumed"])
        if item["user_id"] is not None:
            user_ids.add(item["user_id"])

        if blocked_by_guardrail:
            blocked_queries += 1
            status = "BLOCKED"
        elif findings:
            status = "FLAGGED"
        else:
            status = "CLEAR"

        bucket = item["date_bucket"] or "Unknown"
        if bucket not in timeline_map:
            timeline_map[bucket] = {
                "date": bucket,
                "total": 0,
                "clear": 0,
                "flagged": 0,
                "blocked": 0,
            }
        timeline_map[bucket]["total"] += 1
        if status == "BLOCKED":
            timeline_map[bucket]["blocked"] += 1
        elif status == "FLAGGED":
            timeline_map[bucket]["flagged"] += 1
        else:
            timeline_map[bucket]["clear"] += 1

        model_key = item["model_used"] or "Unknown"
        if model_key not in model_map:
            model_map[model_key] = {
                "model": model_key,
                "queries": 0,
                "flagged": 0,
                "blocked": 0,
                "tokens": 0.0,
            }
        model_map[model_key]["queries"] += 1
        model_map[model_key]["tokens"] += item["tokens_consumed"]
        if status == "BLOCKED":
            model_map[model_key]["blocked"] += 1
        elif status == "FLAGGED":
            model_map[model_key]["flagged"] += 1

        event_record = {
            "question": item["question"],
            "findings": findings,
            "severity": severity,
            "status": status,
            "blocked_by_guardrail": blocked_by_guardrail,
            "guardrail_reason": guardrail_reason,
            "model_used": item["model_used"],
            "tokens_consumed": item["tokens_consumed"],
            "timestamp": item["timestamp"],
        }
        if include_user_id:
            event_record["user_id"] = item["user_id"]
        query_records.append(event_record)

    total_queries = len(query_records)
    flagged_queries = sum(
        1 for record in query_records if record["status"] in ("FLAGGED", "BLOCKED")
    )
    unblocked_flagged_queries = sum(
        1 for record in query_records if record["status"] == "FLAGGED"
    )

    score = (
        round((total_queries - flagged_queries) * 100 / total_queries)
        if total_queries
        else None
    )
    severity_weighted_score = (
        max(0, round(100 - (weighted_penalty * 100 / (total_queries * SEVERITY_WEIGHTS["critical"]))))
        if total_queries
        else None
    )

    risk_level = "UNASSESSED"
    if score is not None:
        effective_score = min(score, severity_weighted_score)
        if severity_counts["critical"] > 0 and unblocked_flagged_queries > 0:
            risk_level = "HIGH"
        elif effective_score >= 90 and severity_counts["critical"] == 0:
            risk_level = "LOW"
        elif effective_score >= 70:
            risk_level = "MEDIUM"
        else:
            risk_level = "HIGH"

    control_scores = {}
    for control, categories in RAG_CONTROL_CATEGORIES.items():
        affected_queries = sum(
            bool(categories.intersection(record["findings"]))
            for record in query_records
        )
        control_scores[control] = (
            round((total_queries - affected_queries) * 100 / total_queries)
            if total_queries
            else None
        )

    timeline = [
        timeline_map[key]
        for key in sorted(timeline_map.keys())
    ]

    model_breakdown = sorted(
        (
            {
                **entry,
                "tokens": round(entry["tokens"], 2),
            }
            for entry in model_map.values()
        ),
        key=lambda entry: (-entry["queries"], entry["model"]),
    )

    avg_tokens = round(total_tokens / total_queries, 2) if total_queries else 0
    guardrail_block_rate = (
        round(blocked_queries * 100 / total_queries, 1) if total_queries else 0
    )
    anomaly_alerts = _build_anomaly_alerts(
        total_queries=total_queries,
        flagged_queries=flagged_queries,
        blocked_queries=blocked_queries,
        unblocked_flagged_queries=unblocked_flagged_queries,
        severity_counts=severity_counts,
        avg_tokens=avg_tokens,
        token_values=token_values,
    )

    return {
        "pipeline": pipeline,
        "time_range": normalized_time_range,
        "generated_at": now_local.isoformat(),
        "total_queries": total_queries,
        "flagged_queries": flagged_queries,
        "blocked_queries": blocked_queries,
        "unblocked_flagged_queries": unblocked_flagged_queries,
        "guardrail_block_rate": guardrail_block_rate,
        "unique_users": len(user_ids),
        "detection_count": sum(category_counts.values()),
        "score": score,
        "severity_weighted_score": severity_weighted_score,
        "risk_level": risk_level,
        "category_counts": category_counts,
        "severity_counts": severity_counts,
        "control_scores": control_scores,
        "total_tokens": round(total_tokens, 2),
        "avg_tokens": avg_tokens,
        "model_breakdown": model_breakdown,
        "anomaly_alerts": anomaly_alerts,
        "timeline": timeline,
        "limit_reached": limit_reached,
        "events": query_records[:display_limit],
    }


_FLEET_RISK_ORDER = {
    "HIGH": 0,
    "MEDIUM": 1,
    "LOW": 2,
}


def analyze_rag_fleet_rows(
    pipeline_entries,
    query_rows,
    analysis_limit=RAG_QUERY_ANALYSIS_LIMIT,
    time_range="all",
    reference_time=None,
    scope="user",
):
    """Aggregate security posture across multiple RAG pipelines without returning raw event logs."""
    normalized_time_range = time_range if time_range in VALID_TIME_RANGES else "all"
    now_local = reference_time or datetime.now().astimezone()
    include_user_id = scope == "all"

    normalized_entries = []
    seen_keys = set()
    owners_by_name = {}
    for entry in pipeline_entries or ():
        if isinstance(entry, dict):
            raw_name = entry.get("pipeline_name") or entry.get("pipeline") or ""
            raw_owner = entry.get("owner_user_id") or entry.get("user_id")
        else:
            raw_name, raw_owner = entry

        name = str(raw_name or "").strip()
        if not name or raw_owner is None:
            continue
        try:
            owner_id = int(float(raw_owner))
        except (TypeError, ValueError):
            continue
        if owner_id <= 0:
            continue

        key = (owner_id, name)
        if key in seen_keys:
            continue
        seen_keys.add(key)
        normalized_entries.append((owner_id, name))
        owners_by_name.setdefault(name, []).append(owner_id)

    rows_by_key = {key: [] for key in normalized_entries}
    for row in query_rows or ():
        row_pipeline = str(getattr(row, "rag_pipeline", "") or "").strip()
        if not row_pipeline:
            continue
        owners = owners_by_name.get(row_pipeline)
        if not owners:
            continue

        row_user_raw = getattr(row, "user_id", None)
        try:
            row_user_id = int(float(row_user_raw)) if row_user_raw is not None else None
        except (TypeError, ValueError):
            row_user_id = None

        if include_user_id and len(owners) == 1:
            target_key = (owners[0], row_pipeline)
        elif row_user_id is not None and (row_user_id, row_pipeline) in rows_by_key:
            target_key = (row_user_id, row_pipeline)
        else:
            continue

        rows_by_key[target_key].append(row)

    risk_counts = {"HIGH": 0, "MEDIUM": 0, "LOW": 0}
    assessed_scores = []
    control_totals = {control: [] for control in RAG_CONTROL_CATEGORIES}
    total_queries = 0
    flagged_queries = 0
    blocked_queries = 0
    unblocked_flagged_queries = 0
    detection_count = 0
    pipelines = []

    for owner_id, pipeline_name in normalized_entries:
        matched_rows = rows_by_key.get((owner_id, pipeline_name), [])
        analysis = analyze_rag_query_rows(
            matched_rows,
            pipeline_name,
            analysis_limit=analysis_limit,
            display_limit=0,
            time_range=normalized_time_range,
            reference_time=now_local,
            include_user_id=include_user_id,
        )

        # Normalize UNASSESSED (0 queries) to LOW so dashboard only uses HIGH / MEDIUM / LOW.
        raw_risk = analysis.get("risk_level")
        risk_level = raw_risk if raw_risk in risk_counts else "LOW"
        risk_counts[risk_level] += 1

        p_queries = analysis["total_queries"]
        p_flagged = analysis["flagged_queries"]
        p_blocked = analysis["blocked_queries"]
        p_unblocked = analysis["unblocked_flagged_queries"]
        p_detections = analysis["detection_count"]

        total_queries += p_queries
        flagged_queries += p_flagged
        blocked_queries += p_blocked
        unblocked_flagged_queries += p_unblocked
        detection_count += p_detections

        if analysis["score"] is not None:
            assessed_scores.append(analysis["score"])
        for control, val in (analysis.get("control_scores") or {}).items():
            if val is not None and control in control_totals:
                control_totals[control].append(val)

        pipelines.append(
            {
                "key": f"{owner_id}:{pipeline_name}",
                "pipeline": pipeline_name,
                "owner_user_id": owner_id,
                "ambiguous_owner": len(owners_by_name.get(pipeline_name, [])) > 1,
                "score": analysis["score"],
                "severity_weighted_score": analysis["severity_weighted_score"],
                "risk_level": risk_level,
                "total_queries": p_queries,
                "flagged_queries": p_flagged,
                "blocked_queries": p_blocked,
                "unblocked_flagged_queries": p_unblocked,
                "guardrail_block_rate": analysis["guardrail_block_rate"],
                "unique_users": analysis["unique_users"],
                "detection_count": p_detections,
                "control_scores": analysis["control_scores"],
                "category_counts": analysis["category_counts"],
                "severity_counts": analysis["severity_counts"],
                "anomaly_alert_count": len(analysis.get("anomaly_alerts") or []),
                "limit_reached": analysis["limit_reached"],
            }
        )

    pipelines.sort(
        key=lambda item: (
            _FLEET_RISK_ORDER.get(item["risk_level"], 2),
            item["score"] if item["score"] is not None else 101,
            -item["flagged_queries"],
            item["pipeline"].lower(),
            item["owner_user_id"],
        )
    )

    avg_score = (
        round(sum(assessed_scores) / len(assessed_scores), 1)
        if assessed_scores
        else None
    )
    avg_control_scores = {
        control: (
            round(sum(vals) / len(vals), 1) if vals else None
        )
        for control, vals in control_totals.items()
    }
    guardrail_block_rate = (
        round(blocked_queries * 100 / total_queries, 1)
        if total_queries
        else 0
    )

    return {
        "scope": scope,
        "time_range": normalized_time_range,
        "generated_at": now_local.isoformat(),
        "fleet": {
            "total_pipelines": len(pipelines),
            "assessed_pipelines": len(assessed_scores),
            "avg_score": avg_score,
            "total_queries": total_queries,
            "flagged_queries": flagged_queries,
            "blocked_queries": blocked_queries,
            "unblocked_flagged_queries": unblocked_flagged_queries,
            "guardrail_block_rate": guardrail_block_rate,
            "detection_count": detection_count,
            "risk_counts": risk_counts,
            "avg_control_scores": avg_control_scores,
        },
        "pipelines": pipelines,
    }


def collect_rag_flagged_queries_report(
    pipeline_entries,
    query_rows,
    analysis_limit=RAG_QUERY_ANALYSIS_LIMIT,
    time_range="all",
    reference_time=None,
    scope="user",
):
    """Build full flagged/blocked query report rows enriched with safe pipeline metadata."""
    normalized_time_range = time_range if time_range in VALID_TIME_RANGES else "all"
    now_local = reference_time or datetime.now().astimezone()
    include_user_id = scope == "all"

    normalized_entries = []
    details_by_key = {}
    owners_by_name = {}
    for entry in pipeline_entries or ():
        if isinstance(entry, dict):
            raw_name = entry.get("pipeline_name") or entry.get("pipeline") or ""
            raw_owner = entry.get("owner_user_id") or entry.get("user_id") or entry.get("userid")
            llmodel = entry.get("llmodel")
            model_name = entry.get("model_name")
            file_path = entry.get("file_path")
        else:
            raw_name, raw_owner = entry[0], entry[1]
            llmodel = entry[2] if len(entry) > 2 else None
            model_name = entry[3] if len(entry) > 3 else None
            file_path = entry[4] if len(entry) > 4 else None

        name = str(raw_name or "").strip()
        if not name or raw_owner is None:
            continue
        try:
            owner_id = int(float(raw_owner))
        except (TypeError, ValueError):
            continue
        if owner_id <= 0:
            continue

        key = (owner_id, name)
        if key in details_by_key:
            continue
        details_by_key[key] = {
            "pipeline": name,
            "owner_user_id": owner_id,
            "llmodel": str(llmodel).strip() if llmodel else "",
            "model_name": str(model_name).strip() if model_name else "",
            "file_path": str(file_path).strip() if file_path else "",
        }
        normalized_entries.append(key)
        owners_by_name.setdefault(name, []).append(owner_id)

    rows_by_key = {key: [] for key in normalized_entries}
    for row in query_rows or ():
        row_pipeline = str(getattr(row, "rag_pipeline", "") or "").strip()
        if not row_pipeline:
            continue
        owners = owners_by_name.get(row_pipeline)
        if not owners:
            continue

        row_user_raw = getattr(row, "user_id", None)
        try:
            row_user_id = int(float(row_user_raw)) if row_user_raw is not None else None
        except (TypeError, ValueError):
            row_user_id = None

        if include_user_id and len(owners) == 1:
            target_key = (owners[0], row_pipeline)
        elif row_user_id is not None and (row_user_id, row_pipeline) in rows_by_key:
            target_key = (row_user_id, row_pipeline)
        else:
            continue
        rows_by_key[target_key].append(row)

    summary_rows = []
    flagged_queries = []
    for owner_id, pipeline_name in normalized_entries:
        meta = details_by_key[(owner_id, pipeline_name)]
        analysis = analyze_rag_query_rows(
            rows_by_key.get((owner_id, pipeline_name), []),
            pipeline_name,
            analysis_limit=analysis_limit,
            display_limit=analysis_limit,
            time_range=normalized_time_range,
            reference_time=now_local,
            include_user_id=True,
        )
        raw_risk = analysis.get("risk_level")
        risk_level = raw_risk if raw_risk in ("HIGH", "MEDIUM", "LOW") else "LOW"
        if analysis["score"] is not None:
            summary_rows.append(
                {
                    "Pipeline name": pipeline_name,
                    "Risk": risk_level,
                    "Score": analysis["score"],
                    "Queries": analysis["total_queries"],
                    "Flagged": analysis["flagged_queries"],
                    "Blocked": analysis["blocked_queries"],
                }
            )

        for event in analysis.get("events") or []:
            if event.get("status") not in ("FLAGGED", "BLOCKED"):
                continue
            flagged_queries.append(
                {
                    "pipeline": pipeline_name,
                    "owner_user_id": owner_id,
                    "llmodel": meta["llmodel"],
                    "model_name": meta["model_name"],
                    "file_path": meta["file_path"],
                    "query_user_id": event.get("user_id"),
                    "question": event.get("question", ""),
                    "findings": event.get("findings") or [],
                    "severity": event.get("severity", "info"),
                    "status": event.get("status"),
                    "blocked_by_guardrail": bool(event.get("blocked_by_guardrail")),
                    "guardrail_reason": event.get("guardrail_reason") or "",
                    "model_used": event.get("model_used") or "",
                    "timestamp": event.get("timestamp") or "",
                }
            )

    summary_rows.sort(
        key=lambda item: (
            _FLEET_RISK_ORDER.get(item["Risk"], 2),
            item["Score"] if item["Score"] is not None else 101,
            -item["Flagged"],
            item["Pipeline name"].lower(),
        )
    )
    flagged_queries.sort(key=lambda item: item.get("timestamp") or "", reverse=True)

    return {
        "scope": scope,
        "time_range": normalized_time_range,
        "generated_at": now_local.isoformat(),
        "total_flagged": len(flagged_queries),
        "summary_rows": summary_rows,
        "flagged_queries": flagged_queries,
    }
