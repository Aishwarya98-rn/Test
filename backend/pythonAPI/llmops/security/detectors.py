import re


EMAIL_PATTERN = re.compile(
    r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"
)

PAN_PATTERN = re.compile(
    r"\b[A-Z]{5}[0-9]{4}[A-Z]\b",
    re.IGNORECASE,
)

INDIAN_MOBILE_PATTERN = re.compile(
    r"(?<!\d)(?:\+91[\s-]?|91[\s-]?)?([6-9][0-9]{9})(?!\d)"
)

AADHAAR_PATTERN = re.compile(
    r"(?<!\d)([0-9]{4}[\s-]?[0-9]{4}[\s-]?[0-9]{4})(?!\d)"
)

AADHAAR_CONTEXT_PATTERN = re.compile(
    r"\b(?:aadhaar|aadhar|aadhaar\s*(?:number|no|id)|"
    r"aadhar\s*(?:number|no|id))\b",
    re.IGNORECASE,
)

DOB_CONTEXT_PATTERN = re.compile(
    r"\b(?:date[\s_-]*of[\s_-]*birth|birth[\s_-]*date|dob)\b",
    re.IGNORECASE,
)


DOB_PATTERN = re.compile(
    r"(?<!\d)(?:"
    r"(?:0?[1-9]|[12][0-9]|3[01])[-/.]"
    r"(?:0?[1-9]|1[0-2])[-/.]"
    r"(?:19|20)[0-9]{2}"
    r"|"
    r"(?:19|20)[0-9]{2}[-/.]"
    r"(?:0?[1-9]|1[0-2])[-/.]"
    r"(?:0?[1-9]|[12][0-9]|3[01])"
    r")(?!\d)"
)


PASSPORT_CONTEXT_PATTERN = re.compile(
    r"\b(?:passport|passport[\s_-]*(?:number|no|id))\b",
    re.IGNORECASE,
)


INDIAN_PASSPORT_PATTERN = re.compile(
    r"(?<![A-Za-z0-9])[A-Z][0-9]{7}(?![A-Za-z0-9])",
    re.IGNORECASE,
)

CREDIT_CARD_PATTERN = re.compile(
    r"(?<!\d)(?:[0-9][\s-]?){12,18}[0-9](?!\d)"
)

CREDIT_CARD_CONTEXT_PATTERN = re.compile(
    r"\b(?:credit[\s_-]*card|card[\s_-]*(?:number|no)|"
    r"credit[\s_-]*card[\s_-]*(?:number|no))\b",
    re.IGNORECASE,
)

IFSC_CONTEXT_PATTERN = re.compile(
    r"\b(?:ifsc|ifsc[\s_-]*(?:code|number|no))\b",
    re.IGNORECASE,
)


IFSC_PATTERN = re.compile(
    r"(?<![A-Za-z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])",
    re.IGNORECASE,
)


UPI_CONTEXT_PATTERN = re.compile(
    r"\b(?:upi|upi[\s_-]*id|vpa|virtual[\s_-]*payment[\s_-]*address)\b",
    re.IGNORECASE,
)


UPI_PATTERN = re.compile(
    r"(?<![A-Za-z0-9._-])"
    r"[A-Za-z0-9._-]{2,64}"
    r"@[A-Za-z][A-Za-z0-9._-]{1,63}"
    r"(?![A-Za-z0-9._-])"
)


BANK_ACCOUNT_CONTEXT_PATTERN = re.compile(
    r"\b(?:bank[\s_-]*account|account[\s_-]*(?:number|no)|"
    r"bank[\s_-]*account[\s_-]*(?:number|no))\b",
    re.IGNORECASE,
)


BANK_ACCOUNT_PATTERN = re.compile(
    r"(?<!\d)[0-9]{9,18}(?!\d)"
)

API_KEY_CONTEXT_PATTERN = re.compile(
    r"\b(?:api[\s_-]*key|apikey)\b",
    re.IGNORECASE,
)

PASSWORD_CONTEXT_PATTERN = re.compile(
    r"\b(?:password|passwd|pwd|passcode)\b",
    re.IGNORECASE,
)

PIN_CONTEXT_PATTERN = re.compile(
    r"\b(?:pin|atm[\s_-]*pin|transaction[\s_-]*pin|"
    r"security[\s_-]*pin|login[\s_-]*pin|mpin)\b",
    re.IGNORECASE,
)


PIN_PATTERN = re.compile(
    r"(?<!\d)[0-9]{4,6}(?!\d)"
)


OTP_CONTEXT_PATTERN = re.compile(
    r"\b(?:otp|one[\s_-]*time[\s_-]*password|"
    r"one[\s_-]*time[\s_-]*passcode|verification[\s_-]*code|"
    r"authentication[\s_-]*code)\b",
    re.IGNORECASE,
)


OTP_PATTERN = re.compile(
    r"(?<!\d)[0-9]{4,8}(?!\d)"
)

SECRET_CONTEXT_PATTERN = re.compile(
    r"\b(?:secret|client[\s_-]*secret|access[\s_-]*token|"
    r"auth[\s_-]*token|bearer[\s_-]*token|private[\s_-]*key)\b",
    re.IGNORECASE,
)

JWT_CONTEXT_PATTERN = re.compile(
    r"\b(?:jwt|json[\s_-]*web[\s_-]*token|"
    r"id[\s_-]*token|bearer[\s_-]*token)\b",
    re.IGNORECASE,
)


JWT_PATTERN = re.compile(
    r"(?<![A-Za-z0-9_-])"
    r"eyJ[A-Za-z0-9_-]+"
    r"\.[A-Za-z0-9_-]+"
    r"\.[A-Za-z0-9_-]+"
    r"(?![A-Za-z0-9_-])"
)


AWS_ACCESS_KEY_CONTEXT_PATTERN = re.compile(
    r"\b(?:aws[\s_-]*access[\s_-]*key|"
    r"aws[\s_-]*access[\s_-]*key[\s_-]*id|"
    r"access[\s_-]*key[\s_-]*id)\b",
    re.IGNORECASE,
)


AWS_ACCESS_KEY_PATTERN = re.compile(
    r"(?<![A-Z0-9])(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Z0-9])"
)


PRIVATE_KEY_CONTEXT_PATTERN = re.compile(
    r"\b(?:private[\s_-]*key|ssh[\s_-]*private[\s_-]*key|"
    r"rsa[\s_-]*private[\s_-]*key)\b",
    re.IGNORECASE,
)


PRIVATE_KEY_PATTERN = re.compile(
    r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"
    r"[\s\S]*?"
    r"-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
    re.IGNORECASE,
)

CREDENTIAL_VALUE_PATTERN = re.compile(
    r"[A-Za-z0-9_./+=:@$!%*?#~-]{4,}"
)


def _mask_email(value):
    local, domain = value.split("@", 1)

    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[:2] + ("*" * max(2, len(local) - 2))

    return f"{masked_local}@{domain}"


def _mask_pan(value):
    value = value.upper()

    if len(value) != 10:
        return "**********"

    return value[:2] + "***" + value[5:9] + "*"


def _mask_phone(value):
    digits = re.sub(r"\D", "", value)

    if len(digits) >= 10:
        return "XXXXXX" + digits[-4:]

    return "**********"

def _mask_aadhaar(value):
    digits = re.sub(r"\D", "", str(value))

    if len(digits) != 12:
        return "XXXX XXXX XXXX"

    return "XXXX XXXX " + digits[-4:]

def _mask_dob(value):
    value = str(value).strip()

    year_match = re.search(
        r"\b(?:19|20)[0-9]{2}\b",
        value,
    )

    if not year_match:
        return "**/**/****"

    return "**/**/" + year_match.group(0)

def _mask_passport(value):
    value = re.sub(
        r"[^A-Za-z0-9]",
        "",
        str(value),
    ).upper()

    if len(value) != 8:
        return "********"

    return value[0] + "*****" + value[-2:]

def _mask_credit_card(value):
    digits = re.sub(r"\D", "", str(value))

    if len(digits) < 4:
        return "****"

    return ("*" * (len(digits) - 4)) + digits[-4:]

def _mask_ifsc(value):
    value = str(value).strip().upper()

    if len(value) != 11:
        return "***********"

    return value[:4] + "*******"


def _mask_upi(value):
    value = str(value).strip()

    if "@" not in value:
        return "********"

    handle, provider = value.split("@", 1)

    if len(handle) <= 2:
        masked_handle = handle[0] + "*"
    else:
        masked_handle = handle[:2] + ("*" * (len(handle) - 2))

    return masked_handle + "@" + provider


def _mask_bank_account(value):
    digits = re.sub(
        r"\D",
        "",
        str(value),
    )

    if len(digits) < 4:
        return "****"

    return ("*" * (len(digits) - 4)) + digits[-4:]

def _mask_credential(value):
    value = str(value).strip()

    if len(value) <= 4:
        return "****"

    if len(value) <= 8:
        return value[:1] + ("*" * (len(value) - 2)) + value[-1:]

    return value[:3] + ("*" * (len(value) - 6)) + value[-3:]

def _mask_numeric_credential(value):
    digits = re.sub(
        r"\D",
        "",
        str(value),
    )

    if not digits:
        return "****"

    return "*" * len(digits)


def _mask_jwt(value):
    value = str(value).strip()

    if len(value) < 12:
        return "************"

    return value[:6] + "..." + value[-4:]


def _mask_aws_access_key(value):
    value = str(value).strip().upper()

    if len(value) != 20:
        return "********************"

    return value[:4] + ("*" * 12) + value[-4:]


def _mask_private_key(_value):
    return "-----BEGIN PRIVATE KEY-----[REDACTED]"

def _finding(finding_type, severity, masked_value, location):
    return {
        "type": finding_type,
        "severity": severity,
        "masked_value": masked_value,
        "location": dict(location),
    }

def _detect_contextual_credential(
    text,
    location,
    context_pattern,
    finding_type,
):
    findings = []

    text = str(text).strip()
    column = str(location.get("column") or "").strip()

    # CSV / Excel
    if column:
        if not context_pattern.search(column):
            return findings

        if not text:
            return findings

        match = CREDENTIAL_VALUE_PATTERN.search(text)

        if not match:
            return findings

        value = match.group(0)

        findings.append(
            _finding(
                finding_type,
                "critical",
                _mask_credential(value),
                location,
            )
        )

        return findings

    # PDF / unstructured text
    context_match = context_pattern.search(text)

    if not context_match:
        return findings

    # Look only at content following the identified label.
    remaining_text = text[context_match.end():].lstrip()

    # Remove common separators:
    # API Key: value
    # Password = value
    # Client Secret - value
    remaining_text = re.sub(
        r"^[\s:=\-]+",
        "",
        remaining_text,
    )

    match = CREDENTIAL_VALUE_PATTERN.search(remaining_text)

    if not match:
        return findings

    value = match.group(0)

    findings.append(
        _finding(
            finding_type,
            "critical",
            _mask_credential(value),
            location,
        )
    )

    return findings

def detect_api_key(text, location):
    return _detect_contextual_credential(
        text,
        location,
        API_KEY_CONTEXT_PATTERN,
        "API_KEY",
    )

def detect_password(text, location):
    text = str(text)
    column = str(
        location.get("column")
        or ""
    )

    context_text = column or text

    if OTP_CONTEXT_PATTERN.search(context_text):
        return []

    return _detect_contextual_credential(
        text,
        location,
        PASSWORD_CONTEXT_PATTERN,
        "PASSWORD",
    )

def detect_secret(text, location):
    text = str(text)
    column = str(
        location.get("column")
        or ""
    )

    context_text = column or text

    if (
        JWT_PATTERN.search(text)
        or AWS_ACCESS_KEY_PATTERN.search(
            text.upper()
        )
        or PRIVATE_KEY_PATTERN.search(text)
        or JWT_CONTEXT_PATTERN.search(
            context_text
        )
        or AWS_ACCESS_KEY_CONTEXT_PATTERN.search(
            context_text
        )
        or PRIVATE_KEY_CONTEXT_PATTERN.search(
            context_text
        )
    ):
        return []

    return _detect_contextual_credential(
        text,
        location,
        SECRET_CONTEXT_PATTERN,
        "SECRET",
    )

def detect_email(text, location):
    findings = []

    for match in EMAIL_PATTERN.finditer(str(text)):
        value = match.group(0)

        findings.append(
            _finding(
                "EMAIL",
                "low",
                _mask_email(value),
                location,
            )
        )

    return findings


def detect_pan(text, location):
    findings = []

    for match in PAN_PATTERN.finditer(str(text)):
        value = match.group(0)

        findings.append(
            _finding(
                "PAN",
                "high",
                _mask_pan(value),
                location,
            )
        )

    return findings


def detect_phone(text, location):
    findings = []

    for match in INDIAN_MOBILE_PATTERN.finditer(str(text)):
        value = match.group(0)

        findings.append(
            _finding(
                "PHONE",
                "low",
                _mask_phone(value),
                location,
            )
        )

    return findings

_CLAUSE_END_PATTERN = re.compile(r"(?:\n|;|(?<!\d)\.(?=\s|$))")
_CONTEXTUAL_BRIDGE_PATTERN = re.compile(
    r"^(?:[\s:=\-\(\[\"'*_]|(?:number|no\.?|id|code|is|was)\b)*$",
    re.IGNORECASE,
)


def _match_contextual_value(text, context_match, value_pattern, proximity_length):
    """Match value_pattern within the same clause after context_match."""
    nearby_text = text[
        context_match.end():
        context_match.end() + proximity_length
    ]
    clause = _CLAUSE_END_PATTERN.split(nearby_text, maxsplit=1)[0]
    match = value_pattern.search(clause)
    if not match:
        return None
    if not _CONTEXTUAL_BRIDGE_PATTERN.match(clause[:match.start()]):
        return None
    return match


def _detect_contextual_value(
    text,
    location,
    context_pattern,
    value_pattern,
    finding_type,
    severity,
    mask_function,
    proximity_length=80,
):
    findings = []

    text = str(text)
    column = str(
        location.get("column")
        or ""
    )

    # CSV / Excel:
    # The column name must identify the value type.
    if column:
        if not context_pattern.search(column):
            return findings

        for match in value_pattern.finditer(text):
            value = match.group(0)

            findings.append(
                _finding(
                    finding_type,
                    severity,
                    mask_function(value),
                    location,
                )
            )

        return findings

    # PDF / unstructured text:
    # Inspect only content in the same clause immediately following the label.
    for context_match in context_pattern.finditer(text):
        match = _match_contextual_value(
            text, context_match, value_pattern, proximity_length,
        )

        if not match:
            continue

        value = match.group(0)

        findings.append(
            _finding(
                finding_type,
                severity,
                mask_function(value),
                location,
            )
        )

    return findings

def detect_pin(text, location):
    return _detect_contextual_value(
        text=text,
        location=location,
        context_pattern=PIN_CONTEXT_PATTERN,
        value_pattern=PIN_PATTERN,
        finding_type="PIN",
        severity="critical",
        mask_function=_mask_numeric_credential,
        proximity_length=30,
    )


def detect_otp(text, location):
    return _detect_contextual_value(
        text=text,
        location=location,
        context_pattern=OTP_CONTEXT_PATTERN,
        value_pattern=OTP_PATTERN,
        finding_type="OTP",
        severity="critical",
        mask_function=_mask_numeric_credential,
        proximity_length=40,
    )

def detect_dob(text, location):
    return _detect_contextual_value(
        text=text,
        location=location,
        context_pattern=DOB_CONTEXT_PATTERN,
        value_pattern=DOB_PATTERN,
        finding_type="DOB",
        severity="high",
        mask_function=_mask_dob,
        proximity_length=40,
    )


def detect_passport(text, location):
    return _detect_contextual_value(
        text=text,
        location=location,
        context_pattern=PASSPORT_CONTEXT_PATTERN,
        value_pattern=INDIAN_PASSPORT_PATTERN,
        finding_type="PASSPORT",
        severity="high",
        mask_function=_mask_passport,
        proximity_length=40,
    )

def detect_ifsc(text, location):
    return _detect_contextual_value(
        text=text,
        location=location,
        context_pattern=IFSC_CONTEXT_PATTERN,
        value_pattern=IFSC_PATTERN,
        finding_type="IFSC",
        severity="high",
        mask_function=_mask_ifsc,
        proximity_length=40,
    )


def detect_upi(text, location):
    return _detect_contextual_value(
        text=text,
        location=location,
        context_pattern=UPI_CONTEXT_PATTERN,
        value_pattern=UPI_PATTERN,
        finding_type="UPI_ID",
        severity="high",
        mask_function=_mask_upi,
        proximity_length=80,
    )


def detect_bank_account(text, location):
    return _detect_contextual_value(
        text=text,
        location=location,
        context_pattern=BANK_ACCOUNT_CONTEXT_PATTERN,
        value_pattern=BANK_ACCOUNT_PATTERN,
        finding_type="BANK_ACCOUNT",
        severity="high",
        mask_function=_mask_bank_account,
        proximity_length=50,
    )

def detect_aadhaar(text, location):
    findings = []

    text = str(text)
    column = str(location.get("column") or "")

    # CSV / Excel:
    # The column itself provides the Aadhaar context.
    if column:
        if not AADHAAR_CONTEXT_PATTERN.search(column):
            return findings

        for match in AADHAAR_PATTERN.finditer(text):
            value = match.group(0)

            findings.append(
                _finding(
                    "AADHAAR",
                    "high",
                    _mask_aadhaar(value),
                    location,
                )
            )

        return findings

    # PDF / unstructured text:
    # Find each Aadhaar label and inspect only the clause immediately
    # following that label instead of scanning every number on the page.
    for context_match in AADHAAR_CONTEXT_PATTERN.finditer(text):
        match = _match_contextual_value(
            text, context_match, AADHAAR_PATTERN, 80,
        )

        if not match:
            continue

        value = match.group(0)

        findings.append(
            _finding(
                "AADHAAR",
                "high",
                _mask_aadhaar(value),
                location,
            )
        )

    return findings

def detect_jwt(text, location):
    findings = []

    for match in JWT_PATTERN.finditer(
        str(text)
    ):
        value = match.group(0)

        findings.append(
            _finding(
                "JWT",
                "critical",
                _mask_jwt(value),
                location,
            )
        )

    return findings


def detect_aws_access_key(text, location):
    findings = []

    for match in AWS_ACCESS_KEY_PATTERN.finditer(
        str(text).upper()
    ):
        value = match.group(0)

        findings.append(
            _finding(
                "AWS_ACCESS_KEY",
                "critical",
                _mask_aws_access_key(value),
                location,
            )
        )

    return findings


def detect_private_key(text, location):
    findings = []
    text = str(text)

    for match in PRIVATE_KEY_PATTERN.finditer(text):
        findings.append(
            _finding(
                "PRIVATE_KEY",
                "critical",
                _mask_private_key(
                    match.group(0)
                ),
                location,
            )
        )

    return findings

def detect_credit_card(text, location):
    findings = []

    text = str(text)
    column = str(location.get("column") or "")

    # CSV / Excel:
    # The column itself provides the credit-card context.
    if column:
        if not CREDIT_CARD_CONTEXT_PATTERN.search(column):
            return findings

        for match in CREDIT_CARD_PATTERN.finditer(text):
            value = match.group(0)

            findings.append(
                _finding(
                    "CREDIT_CARD",
                    "critical",
                    _mask_credit_card(value),
                    location,
                )
            )

        return findings

    # PDF / unstructured text:
    # Inspect only the value immediately following the card label.
    for context_match in CREDIT_CARD_CONTEXT_PATTERN.finditer(text):
        nearby_text = text[
            context_match.end():
            context_match.end() + 100
        ]

        nearby_text = re.sub(
            r"^[\s:=\-]*(?:number|no)?[\s:=\-]*",
            "",
            nearby_text,
            flags=re.IGNORECASE,
        )

        match = CREDIT_CARD_PATTERN.match(nearby_text)

        if not match:
            continue

        value = match.group(0)

        findings.append(
            _finding(
                "CREDIT_CARD",
                "critical",
                _mask_credit_card(value),
                location,
            )
        )

    return findings

DETECTORS = {
    "email": detect_email,
    "phone": detect_phone,
    "pan": detect_pan,
    "aadhaar": detect_aadhaar,
    "dob": detect_dob,
    "passport": detect_passport,
    "credit_card": detect_credit_card,
    "ifsc": detect_ifsc,
    "upi": detect_upi,
    "bank_account": detect_bank_account,
    "password": detect_password,
    "pin": detect_pin,
    "otp": detect_otp,
    "api_key": detect_api_key,
    "secret": detect_secret,
    "jwt": detect_jwt,
    "aws_access_key": detect_aws_access_key,
    "private_key": detect_private_key,
}

def scan_cells(cells, enabled_guardrails=None):
    """
    Run enabled detectors against extracted cells.

    enabled_guardrails example:
        {
            "email": True,
            "phone": True,
            "pan": False,
        }
    """
    if enabled_guardrails is None:
        enabled_guardrails = {
            detector_name: True
            for detector_name in DETECTORS
        }

    findings = []

    for cell in cells:
        text = cell.get("text", "")
        location = cell.get("location", {})

        for detector_name, detector in DETECTORS.items():
            if not enabled_guardrails.get(detector_name, False):
                continue

            findings.extend(
                detector(
                    text,
                    location,
                )
            )

    return findings
