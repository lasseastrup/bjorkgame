// The storyteller: decides what happens next. Each chapter is a coroutine in its own file.
export class Story {
  constructor(game) {
    this.game = game;
  }
  async load() {}
  start(params) {
    const g = this.game;
    g.ui.loading(1);
    g.brush.owned = true;
    g.canBush = true;
    g.shell = true;
    g.bookOwned = true;
    Object.assign(g.player.powers, { super: true, prut: true, glide: true, snow: false });
    g.state.friends = { muffin: true };
    g.muffin.on = true;
    g.player.place(3, 16, 0.3);
    g.muffin.beside();
    g.cam.behind();
    g.cam.snap();
    g.mood.snapLight = true;
    g.ui.show(true);
    g.world.ground.rebuild();
    void params;
  }
}
