import { describe, expect, it } from "vitest";
import { parseDiagram } from "@/model/diagram";

const targetFragments = import.meta.glob<string>("./target/**/*.json", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("example target diagram", () => {
  const target = parseDiagram(targetFragments);

  it("sends notifications only from the order event consumer", () => {
    const callers = [...target.edges.values()]
      .filter((edge) => edge.target === "sms")
      .map((edge) => edge.source);
    expect(callers).toEqual(["notifier"]);
  });
});
