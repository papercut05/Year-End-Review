import { describe, expect, it } from "vitest";
import { GUEST_EMAIL_DOMAIN, clientIp, isGuestEmail } from "@/lib/auth/guest";

describe("guest helpers", () => {
  it("recognises guest emails only on the guest domain", () => {
    expect(isGuestEmail(`guest-abc@${GUEST_EMAIL_DOMAIN}`)).toBe(true);
    expect(isGuestEmail("judge@yearinreview.app")).toBe(false);
    expect(isGuestEmail(`someone@evil${GUEST_EMAIL_DOMAIN}`)).toBe(false);
  });

  it("takes the first x-forwarded-for hop as the client IP", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
