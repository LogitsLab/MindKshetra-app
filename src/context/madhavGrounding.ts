/**
 * Does a chart attached in MadhavContext belong to this conversation?
 *
 * A chart stays in MadhavContext after a chart question ("Ask Madhav about
 * this chart", "My chart"). It used to ride along into every later
 * conversation too, including a fresh one from the Ask Madhav badge. A chart
 * travelling with a message makes the server answer chart-only, so people who
 * had once asked about their chart could no longer ask Madhav anything else.
 *
 * A fresh conversation (?mode=new or incognito) now starts without the chart
 * it found; a chart attached on the screen itself (the "My chart" chip) still
 * counts. `chartSeq` goes up each time a chart is attached, so the screen can
 * tell the two apart even when it is the same chart.
 */
export function chartBelongsToConversation(state: {
  freshConversation: boolean;
  chartSeqAtOpen: number;
  chartSeq: number;
}): boolean {
  if (!state.freshConversation) return true;
  return state.chartSeq !== state.chartSeqAtOpen;
}
