// Treat everything collected in the isolated world as untrusted. Only seal()
// returns a graph to Chrome. Neither the cleartext dictionary nor the address
// equivalence map survives this scan.
const marker = "⟦AXO-skryto⟧";
// The URL, free text and structured data filters use the same field names.
const fieldName =
  /(?:(?:access|refresh|id|auth|api|csrf|session|bearer)[-_ ]?)?token|api[-_ ]?key|key|password|passwd|secret|client[-_ ]?secret|auth(?:orization)?|signature|session(?:[-_ ]?id)?|code|email|telephone|phone/;
const field = new RegExp("^(" + fieldName.source + ")$", "i");
export const sensitive = (key) => field.test(key);
// Commas and semicolons are valid within a URL parameter.
const parameter = new RegExp(
  "([?&#](?:" + fieldName.source + String.raw`)=)([^\s"'&#<>⟦]+)`,
  "gi",
);
const assignment = new RegExp(
  String.raw`((?:^|[^\w])(?:` +
    fieldName.source +
    String.raw`)["']?\s*[:=]\s*["']?(?:bearer\s+)?)([^\s"'&#,;<>}\]⟦]+)`,
  "gi",
);
const bearer = /(\bbearer\s+)([^\s"'&#,;<>}\]⟦]+)/gi;
const phone =
  /(?<!\d)(?:(?:\+|00)?420[ .\u00a0-]?)?\d{3}[ .\u00a0-]?\d{3}[ .\u00a0-]?\d{3}(?!\d)/g;
const email = /[\w.+-]{1,64}@[\w.-]+\.[a-z]+/gi;

function decoded(s) {
  // Check encoded keys as well as encoded values, including nested redirects.
  for (let i = 0; i < 2 && /%[0-9a-f]{2}/i.test(s); i++) {
    s = s.replace(/(?:%[0-9a-f]{2})+/gi, (part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
  }
  return s;
}

export function privacy() {
  const aliases = new Map(),
    secrets = new Set();
  let applied = false;
  function addressId(address) {
    if (!address) return null;
    if (!aliases.has(address)) aliases.set(address, "u" + (aliases.size + 1));
    return aliases.get(address);
  }
  function remember(value) {
    applied = true;
    // Do not globally replace short ordinary words and numbers. Their owning
    // sensitive fields are masked regardless of length.
    if (
      typeof value === "string" &&
      value.length >= 6 &&
      !value.includes(marker)
    )
      secrets.add(value);
    return marker;
  }
  function discover(value) {
    if (typeof value === "string") {
      const plain = decoded(value);
      for (const rule of [parameter, assignment, bearer]) {
        for (const m of plain.matchAll(rule)) remember(m[2]);
      }
    } else if (value && typeof value === "object") {
      for (const child of Object.values(value)) discover(child);
    }
  }
  function scrub(s) {
    let value = s
      .replace(/(https?:\/\/)[^/\s"'<>]+@/gi, "$1" + marker + "@")
      .replace(parameter, "$1" + marker)
      .replace(assignment, "$1" + marker)
      .replace(bearer, "$1" + marker)
      .replace(/(\btel:)[+()\d. -]+/gi, "$1" + marker)
      .replace(phone, marker)
      .replace(email, marker);
    for (const secret of secrets)
      if (value.includes(secret)) value = value.replaceAll(secret, marker);
    return value;
  }
  function clean(s) {
    let value = scrub(s);
    // Keep benign URLs byte-for-byte. Suppress encoded sensitive fields when
    // decoding them would change URL syntax.
    const plain = decoded(value);
    if (plain !== value && scrub(plain) !== plain) value = marker;
    if (value !== s) applied = true;
    return value;
  }
  function seal(data) {
    // Learn labeled secrets first, even if an earlier title/text repeats one.
    const json = new Map();
    for (const block of data.blocks) {
      if (block.kind !== "JSON-LD") continue;
      try {
        const obj = JSON.parse(block.raw, (key, v) =>
          sensitive(key) ? remember(v) : v,
        );
        json.set(block, obj);
        discover(obj);
      } catch {
        /* malformed sources still pass through plain-text filters */
      }
    }
    discover(data);
    const visited = new WeakSet();
    function sanitize(obj) {
      if (visited.has(obj)) return;
      visited.add(obj);
      for (const [key, val] of Object.entries(obj)) {
        if (typeof val === "string") {
          if (key === "raw" && json.has(obj)) {
            // Keep valid JSON valid, including escaped strings, sensitive keys,
            // numeric phones and unchanged whitespace in unredacted sources.
            const sanitized = JSON.stringify(json.get(obj), (_, v) => {
              if (typeof v === "string") return clean(v);
              if (typeof v === "number" && clean(String(v)) !== String(v))
                return marker;
              return v;
            });
            obj.raw =
              sanitized.includes(marker) || clean(val) !== val
                ? clean(sanitized)
                : val;
          } else obj[key] = clean(val);
        } else if (val && typeof val === "object") sanitize(val);
      }
    }
    sanitize(data);
    for (const row of data.links)
      row.private = row.raw.includes(marker) || row.url.includes(marker);
    data.redaction = { marker, applied, scope: "snapshot" };
    return data;
  }
  return { seal, addressId, remember };
}
