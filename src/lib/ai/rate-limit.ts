/** 60 saniyelik kayan pencerede dakika başı token sınırı. */
export class RateLimiter {
  private used: { at: number; tokens: number }[] = [];
  constructor(private readonly tokensPerMinute: number) {}

  async acquire(tokens: number): Promise<void> {
    for (;;) {
      const now = Date.now();
      this.used = this.used.filter((u) => now - u.at < 60_000);
      const total = this.used.reduce((sum, u) => sum + u.tokens, 0);
      // Tek başına sınırı aşan istek, pencere boşken yine gönderilir.
      if (this.used.length === 0 || total + tokens <= this.tokensPerMinute) {
        this.used.push({ at: now, tokens });
        return;
      }
      await new Promise((r) => setTimeout(r, this.used[0].at + 60_000 - now));
    }
  }
}
