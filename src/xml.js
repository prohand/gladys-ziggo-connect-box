// -----------------------------------------------------------------------------
// Minimal XML reading for the Connect Box answers.
//
// The box answers flat, machine-generated XML documents (`<cm_state>`,
// `<LanUserTable>`...): a few regular expressions read them without adding a
// runtime dependency (the SDK is the only one allowed). Tags are matched
// exactly, so a `<Temperature>` lookup never matches `<TunnerTemperature>`.
// -----------------------------------------------------------------------------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, entity) => {
    if (entity[0] === '#') {
      const code =
        entity[1] === 'x' || entity[1] === 'X'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function stripCdata(text) {
  return text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

function escapeTag(tag) {
  return tag.replace(/[^A-Za-z0-9_.-]/g, '');
}

/**
 * Inner XML of every `<tag>...</tag>` element, in document order.
 * @param {string} xml
 * @param {string} tag
 * @returns {string[]}
 */
export function xmlBlocks(xml, tag) {
  if (typeof xml !== 'string') {
    return [];
  }
  const name = escapeTag(tag);
  const pattern = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'g');
  return [...xml.matchAll(pattern)].map((match) => match[1]);
}

/**
 * Text of the first `<tag>` element, trimmed and decoded; `null` when absent
 * (an empty element `<tag/>` or `<tag></tag>` reads as an empty string).
 * @param {string} xml
 * @param {string} tag
 * @returns {string | null}
 */
export function xmlText(xml, tag) {
  if (typeof xml !== 'string') {
    return null;
  }
  const name = escapeTag(tag);
  if (new RegExp(`<${name}\\s*/>`).test(xml) && !new RegExp(`<${name}(?:\\s[^>]*)?>`).test(xml)) {
    return '';
  }
  const [inner] = xmlBlocks(xml, name);
  if (inner === undefined) {
    return null;
  }
  return decodeEntities(stripCdata(inner)).trim();
}

/**
 * Number read from the first `<tag>` element; `null` when absent or not numeric.
 * @param {string} xml
 * @param {string} tag
 * @returns {number | null}
 */
export function xmlNumber(xml, tag) {
  const text = xmlText(xml, tag);
  if (text === null || text === '') {
    return null;
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}
