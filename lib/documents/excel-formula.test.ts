import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  escapeFormulaInjection,
  isIntendedFormula,
  numberFormatFor,
  sumFormula,
} from "@/lib/documents/excel-formula";

describe("escapeFormulaInjection", () => {
  it("prefixes cells that would run as formulas", () => {
    assert.equal(escapeFormulaInjection("=CMD|calc"), "'=CMD|calc");
    assert.equal(escapeFormulaInjection("+1+1"), "'+1+1");
    assert.equal(escapeFormulaInjection("-2+3"), "'-2+3");
    assert.equal(escapeFormulaInjection("@SUM(A1)"), "'@SUM(A1)");
  });

  it("leaves ordinary text and parsed numbers alone", () => {
    assert.equal(escapeFormulaInjection("Acme"), "Acme");
    assert.equal(escapeFormulaInjection("C-1011"), "C-1011");
  });
});

describe("isIntendedFormula", () => {
  it("accepts SUM and AVERAGE formulas", () => {
    assert.equal(isIntendedFormula("SUM(B2:B4)"), true);
    assert.equal(isIntendedFormula("=AVERAGE(C2:C9)"), true);
    assert.equal(isIntendedFormula("=CMD|calc"), false);
  });
});

describe("sumFormula", () => {
  it("writes a SUM over a column range", () => {
    assert.equal(sumFormula(2, 2, 4), "SUM(B2:B4)");
  });
});

describe("numberFormatFor", () => {
  it("picks a thousands format for grouped numbers", () => {
    assert.equal(numberFormatFor("2,556"), "#,##0.00");
    assert.equal(numberFormatFor("12%"), "0.0%");
  });
});
