function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}

function tryMatchPatterns(text, fallbackCurrency = "USD") {
  const normalized = normalizeText(text);
  if (!normalized) {
    return null;
  }

  const patterns = [
    { regex: /\$\s*(\d+(?:\.\d+)?)/i, currency: "USD" },
    { regex: /USD\s*(\d+(?:\.\d+)?)/i, currency: "USD" },
    { regex: /(\d+(?:\.\d+)?)\s*USD/i, currency: "USD" },
  ];

  for (const pattern of patterns) {
    const match = normalized.match(pattern.regex);
    if (match) {
      return {
        found: true,
        balance: Number(match[1]),
        currency: pattern.currency || fallbackCurrency,
      };
    }
  }

  return null;
}

function parseBalance({ subject = "", body = "", currency = "USD" } = {}) {
  const subjectResult = tryMatchPatterns(subject, currency);
  if (subjectResult) {
    return {
      ...subjectResult,
      source: "subject",
    };
  }

  const bodyResult = tryMatchPatterns(body, currency);
  if (bodyResult) {
    return {
      ...bodyResult,
      source: "body",
    };
  }

  return {
    found: false,
    balance: null,
    currency,
    source: null,
  };
}

module.exports = {
  parseBalance,
};
