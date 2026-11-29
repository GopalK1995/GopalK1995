// UI channel of the authorization matrix (T057, regenerated for AUD-154). Every static workspace page x every tenant role.
// The expectation per cell comes from cypress/fixtures/authz-ui-matrix.json, which scripts/gen-ui-authz-matrix.mjs writes from the REAL
// middleware (src/middleware.ts) called with a signed session for each role: 200 (opens, or shows its own denied state), 403, or a redirect.
// Same matrix as docs/AUTHZ-MATRIX.md. Runs in DEMO mode. Dynamic pages ([id]) are covered by the vitest matrix, not here (a sample id would 404).
import { PERSONA_FOR } from "./_helpers";
import matrix from "../../fixtures/authz-ui-matrix.json";

type Exp = { status: number; location?: string };
const routes = matrix.routes as Record<string, Record<string, Exp>>;

describe("authz-matrix UI channel: every static page x every role matches the generated matrix", () => {
  for (const [role, persona] of Object.entries(PERSONA_FOR)) {
    for (const [path, byRole] of Object.entries(routes)) {
      const exp = byRole[role];
      it(`${role} ${exp.status === 200 ? "opens" : exp.status === 403 ? "is 403 on" : "is redirected from"} ${path}`, () => {
        cy.loginAs(persona as never);
        cy.request({ url: path, failOnStatusCode: false, followRedirect: false }).then((res) => {
          expect(res.status).to.be.oneOf(exp.status === 307 ? [307, 308] : [exp.status]);
          if (exp.location) expect(String(res.headers.location)).to.contain(exp.location);
        });
      });
    }
  }
  it("an unknown URL is a 404 for a signed-in role, never a 403", () => {
    for (const persona of Object.values(PERSONA_FOR)) {
      cy.loginAs(persona as never);
      cy.request({ url: "/settings/no-such-page", failOnStatusCode: false, followRedirect: false }).its("status").should("eq", 404);
    }
  });
});
