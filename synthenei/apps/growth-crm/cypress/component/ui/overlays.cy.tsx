import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

describe("Sheet", () => {
  it("opens, keeps focus inside the dialog and closes on Escape", () => {
    cy.mount(<Sheet><SheetTrigger>Open</SheetTrigger><SheetContent title="Lead">Details</SheetContent></Sheet>);
    cy.contains("button", "Open").click();
    cy.get("[role=dialog]").should("be.visible").and("contain", "Details");
    cy.focused().closest("[role=dialog]").should("exist");
    cy.get("body").type("{esc}");
    cy.get("[role=dialog]").should("not.exist");
  });
});
