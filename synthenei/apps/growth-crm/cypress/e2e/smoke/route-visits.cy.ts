// AUD-075 (QA-026): one smoke visit per static route, generated from the real route list (every src/app/**/page.tsx without a
// dynamic segment) by the `appRoutes` task in cypress.config.ts, so a new page is covered the day it is added.
// Anonymous: no route may answer 5xx (redirects to /login or /forbidden are fine). Owner (demo): every shell route must also render
// without a runtime-error overlay. Dynamic routes (/leads/[id] ...) are covered by their feature specs.
import { PERSONAS } from "../../support/personas";

describe("smoke: every static route", () => {
  let routes: string[] = [];
  before(() => { cy.task<string[]>("appRoutes").then((r) => { routes = r; expect(r.length, "route list").to.be.greaterThan(30); }); });

  it("answers without a server error when signed out", () => {
    routes.forEach((path) => {
      cy.request({ url: path, failOnStatusCode: false, followRedirect: true }).its("status", { log: false }).should("be.lessThan", 500);
    });
  });

  it("renders every shell route for the owner persona", () => {
    expect(PERSONAS["owner-lawsome"], "owner persona").to.exist;
    cy.loginAs("owner-lawsome");
    routes.filter((p) => !p.startsWith("/admin") && !p.startsWith("/auth") && p !== "/login").forEach((path) => {
      cy.request({ url: path, failOnStatusCode: false }).then((res) => {
        expect(res.status, path).to.be.lessThan(500);
        expect(String(res.body), path).not.to.match(/Unhandled Runtime Error|Application error: a (server|client)-side exception/i);
      });
    });
  });
});
