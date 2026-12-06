// Shared server-side checks for transactional mail forms.
const URL_IN_NAME = /(?:https?:\/\/|www\.|share\.google\/)/iu;
const CONTROL = /[\u0000-\u001f\u007f]/u;

export function validName(value: string): boolean {
  return value.length > 0 && value.length <= 120 &&
    !CONTROL.test(value) && !URL_IN_NAME.test(value);
}

export function validHeader(value: string, max = 200): boolean {
  return value.length > 0 && value.length <= max && !CONTROL.test(value);
}

export function validEmail(value: string): boolean {
  return value.length <= 254 &&
    /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/u.test(value) &&
    !CONTROL.test(value);
}

export function validMessage(value: string): boolean {
  return value.length > 0 && value.length <= 10000 && !value.includes("\u0000");
}

export function validHttpUrl(value: string): boolean {
  if (value.length > 2048 || CONTROL.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username && !url.password && Boolean(url.hostname);
  } catch {
    return false;
  }
}
