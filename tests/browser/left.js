/** When a game, a hunt or a power is over, everything is as it was before. What is not? */
export function leftBehind({ game: g, story: st }) {
  const p = g.player,
    left = [],
    is = (what, bad) => bad && left.push(what);
  is("size", Math.abs(p.size - 1) > 0.02);
  is("weight", p.weight !== 1);
  is("unseen", !!p.unseen);
  is("not shown", !p.actor.shown);
  is(`locked in a scene: ${!!g.cutscene}, talking: ${g.talking?.id}`, p.locked);
  is("time", Math.abs(g.flow.now - 1) > 0.02);
  is("eyelids", g.lids.k > 0.02);
  is("dance", g.dance.on);
  // Evening falls in after.js, and at the Christmas tree when there are presents to unwrap; and the clock on the landing can be turned
  is(`hour: ${g.mood.hour}`, g.mood.hour !== null && g.mood.hour !== undefined && ![21.8, 20.42, st.house.clockHeld].includes(g.mood.hour));
  is(`tune: ${g.mood.tune?.set}`, !!g.mood.tune && !g.mood.tune.house); // (up in the house somebody has put a record on)
  is(`button: ${g.button?.label}`, !!g.button);
  is("aloft", !!p.aloft);
  is("holes", g.holes.list?.length > 0);
  return left;
}
