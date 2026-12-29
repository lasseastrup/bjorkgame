// Act one, cut out of the game's own opening
go((function* () {
  yield* F.skip(1.15);
  yield* F.roll("a1", 6.4);
  yield* F.skip(17.1 - 7.55);
  yield* F.roll("a3", 6.8);
  yield* F.skip(25.6 - 23.9);
  yield* F.roll("a4a", 1.8);
  yield* F.skip(0.25);
  yield* F.roll("a4b", 1.7);
  yield* F.roll("a4c", 2.0);
  yield* F.skip(34.45 - 31.35);
  F.speed = 1.6;
  yield* F.roll("a5", 6.6);
})());
