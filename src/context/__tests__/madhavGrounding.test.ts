import { chartBelongsToConversation } from "../madhavGrounding";

describe("chartBelongsToConversation", () => {
  it("drops a chart left over from an earlier ask when a fresh conversation opens", () => {
    expect(chartBelongsToConversation({ freshConversation: true, chartSeqAtOpen: 3, chartSeq: 3 })).toBe(false);
  });

  it("keeps a chart attached on the screen itself (the My chart chip)", () => {
    expect(chartBelongsToConversation({ freshConversation: true, chartSeqAtOpen: 3, chartSeq: 4 })).toBe(true);
  });

  it("keeps the chart when Madhav was opened to ask about it", () => {
    // Chart screens open /madhav without ?mode=new.
    expect(chartBelongsToConversation({ freshConversation: false, chartSeqAtOpen: 5, chartSeq: 5 })).toBe(true);
  });
});
