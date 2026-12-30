const RESERVED = new Set(["beats", "sound-packs", "listings", "admin", "api", "apply", "checkout", "contact", "copyright", "dashboard", "delivery-policy", "library", "login", "onboarding", "privacy", "refund-policy", "register", "search", "sounds", "terms", "messages", "favicon.ico", "robots.txt", "sitemap.xml",
  "about", "pricing", "legal", "og", "icons", "images", "fonts", "ui-preview", "interaction-review", "upload-review", "seller-setup", "account-terms"]);

export function isReservedUsername(username: string) {
  return RESERVED.has(username.toLowerCase());
}
