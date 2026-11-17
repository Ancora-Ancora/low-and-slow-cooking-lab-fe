/** Leave the SPA for `url` (a full page load). Tests mock this module. */
export function navigateTo(url: string): void {
  window.location.assign(url);
}
