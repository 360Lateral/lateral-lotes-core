import { describe, expect, it } from "vitest";
import { oauthReturnPath } from "../oauth-return-path";

describe("oauthReturnPath", () => {
  it("conserva la ruta local de aprobación con su consulta", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc")).toBe(
      "/.lovable/oauth/consent?authorization_id=abc",
    );
  });
  it("rechaza destinos externos", () => {
    for (const v of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", null]) {
      expect(oauthReturnPath(v)).toBe("/");
    }
  });
});
