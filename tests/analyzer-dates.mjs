import { test } from "node:test";
import assert from "node:assert/strict";
import { compareTime, parseCzechDate, parseDate } from "../src/analyzer/dates.js";

test("ISO calendar dates remain days, including leap years, without overflow normalization", () => {
  for (const day of ["2000-02-29", "2024-02-29", "2026-04-30", "2026-12-27"]) {
    assert.deepEqual(parseDate(day), {
      normalized: day,
      day: true,
      ms: Date.parse(day + "T00:00:00Z"),
    });
  }
  for (const value of [
    "1900-02-29",
    "2026-02-29",
    "2026-04-31",
    "2026-11-31",
    "2026-01-00",
    "2026-00-01",
    "2026-13-01",
    "2026-2-03",
    "20261227",
    "2026",
    "2026-12",
    "27.12.2026",
    "2026-12-27 ",
    null,
    undefined,
    "",
    20261227,
    {},
    ["2026-12-27"],
  ])
    assert.equal(parseDate(value), null, String(value));
});

test("ISO instants normalize the written offset, preserving millisecond precision", () => {
  const expected = {
    day: false,
    normalized: "2026-04-30T22:00:00.000Z",
    ms: Date.UTC(2026, 3, 30, 22),
  };
  for (const stamp of [
    "2026-04-30T22:00Z",
    "2026-04-30T22:00:00.000Z",
    "2026-05-01T00:00:00+02:00",
    "2026-04-30T18:30:00-03:30",
    "2026-05-01T12:00+14:00",
  ])
    assert.deepEqual(parseDate(stamp), expected);
  assert.equal(parseDate("2026-12-27T23:59:59.1+01:00").normalized, "2026-12-27T22:59:59.100Z");
  assert.equal(parseDate("2026-12-27T23:59:59.125Z").ms % 1000, 125);
});

test("Missing zones, impossible times, truncated timestamps or offsets never use the machine zone", () => {
  for (const stamp of [
    "2026-12-27T23:59",
    "2026-12-27T23:59:00",
    "2026-12-27T23:59:00.100",
    "2026-04-31T12:00:00Z",
    "2026-03-29T24:00Z",
    "2026-12-27T23:60Z",
    "2026-12-27T23:59:60Z",
    "2026-12-27 21:00:00Z",
    "2026-12-27Z",
    "2026-12-27T22:00+01",
    "2026-12-27T22:00+25:00",
    "2026-12-27T22:00+01:60",
    "2026-12-27T22:00+14:01",
    "2026-12-27T23:59:59.9991Z",
    "2026-12-27T00:00:00Z/2026-12-31",
    "⟦AXO-skryto⟧",
  ])
    assert.equal(parseDate(stamp), null, stamp);
});

test("Offer day boundaries include the complete Prague day, in winter, summer and on DST transitions", () => {
  for (const [day, start, end] of [
    ["2026-04-30", "2026-04-29T22:00Z", "2026-04-30T22:00Z"],
    ["2026-12-27", "2026-12-26T23:00Z", "2026-12-27T23:00Z"],
    ["2026-03-29", "2026-03-28T23:00Z", "2026-03-29T22:00Z"],
    ["2026-10-25", "2026-10-24T22:00Z", "2026-10-25T23:00Z"],
  ]) {
    const boundary = parseDate(day);
    const justBefore = (text) => parseDate(new Date(Date.parse(text) - 1).toISOString());
    assert.equal(compareTime(justBefore(start), boundary), -1, day);
    assert.equal(compareTime(parseDate(start), boundary), 0, day);
    assert.equal(compareTime(justBefore(end), boundary), 0, day);
    assert.equal(compareTime(parseDate(end), boundary), 1, day);
  }
});

test("Instant boundaries compare absolute times, including both occurrences of a repeated local hour", () => {
  const boundary = parseDate("2026-10-25T02:30:00+02:00");
  assert.equal(compareTime(parseDate("2026-10-25T00:29:59.999Z"), boundary), -1);
  assert.equal(compareTime(parseDate("2026-10-25T00:30:00.000Z"), boundary), 0);
  assert.equal(compareTime(parseDate("2026-10-25T00:30:00.001Z"), boundary), 1);
  assert.equal(compareTime(parseDate("2026-10-25T02:30:00+01:00"), boundary), 1);
  assert.equal(compareTime(parseDate("2026-10-25"), boundary), null);
  assert.equal(compareTime(null, boundary), null);
  assert.equal(compareTime(boundary, null), null);
  assert.equal(compareTime(boundary, { ms: 0 }), null);
  assert.equal(compareTime(boundary, { day: true, ms: 0 }), null);
});

test("Czech full dates support month names, ordinals and non-breaking spaces", () => {
  const months =
    "ledna února března dubna května června července srpna září října listopadu prosince".split(
      " ",
    );
  for (const [i, month] of months.entries()) {
    const day = parseDate("2026-" + String(i + 1).padStart(2, "0") + "-01");
    for (const date of [
      "1. " + (i + 1) + ". 2026",
      "01." + String(i + 1).padStart(2, "0") + ".2026",
      "1. " + month + " 2026",
      "1.\u00a0" + month.toUpperCase() + "\u202f2026",
    ]) {
      assert.deepEqual(parseCzechDate(date), day, date);
    }
  }
  assert.deepEqual(parseCzechDate("  27. prosince 2026  "), parseDate("2026-12-27"));
  assert.deepEqual(parseCzechDate("1. červenec 2026".normalize("NFD")), parseDate("2026-07-01"));
  assert.deepEqual(parseCzechDate("2026-12-27"), parseDate("2026-12-27"));
  assert.deepEqual(parseCzechDate("2026-12-27T00:00:00Z"), parseDate("2026-12-27T00:00:00Z"));
});

test("No Czech endpoint is inferred from a missing year, adjacent text, interval or invalid date", () => {
  for (const date of [
    "1. prosince",
    "27.12.",
    "27. 12. 26",
    "1.–27. 12. 2026",
    "od 1. do 27. prosince 2026",
    "1. ledna 2026 až 3. února 2026",
    "31. dubna 2026",
    "29. února 2026",
    "29. 2. 1900",
    "1. 0. 2026",
    "1. letošního roku",
    "1. prosince 2026 v 17:00",
    "2026-12-27T12:00:00",
    null,
    0,
    true,
    {},
  ])
    assert.equal(parseCzechDate(date), null, String(date));
});
