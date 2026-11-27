export function normalizeIdentityName(value) {
  const clean = String(value ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[.]/g, "")
    .replace(/[^\p{L}\p{N},' -]/gu, "")
    .replace(/\s+/g, " ");

  if (!clean.includes(",")) return clean;
  const [last, ...rest] = clean.split(",").map((part) => part.trim());
  return `${rest.join(" ")} ${last}`.trim().replace(/\s+/g, " ");
}

export function normalizeMemberNumber(value) {
  return String(value ?? "").replace(/\D/g, "");
}

export function normalizeEmail(value) {
  return String(value ?? "").normalize("NFKC").trim().toLowerCase();
}

export function identityMaterial({ name, memberNumber, email }) {
  return [
    normalizeIdentityName(name),
    normalizeMemberNumber(memberNumber),
    normalizeEmail(email),
  ].join("|");
}

export async function hashIdentity(details) {
  const bytes = new TextEncoder().encode(identityMaterial(details));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function findMemberByIdentity(members, details) {
  const hash = await hashIdentity(details);
  return members.find((member) => member.identityHash === hash) ?? null;
}
