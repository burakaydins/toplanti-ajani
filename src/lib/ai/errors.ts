export class QuotaError extends Error {
  constructor(
    message: string,
    readonly retryAfterSec: number,
  ) {
    super(message);
    this.name = "QuotaError";
  }
}

/** Kredi/faturalandırma sorunu: beklemekle geçmez, yedek sağlayıcıya geçilir. */
export class BillingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BillingError";
  }
}
