// Sepän paja - äänet (TYNKÄ: ääniefektejä ei vielä toteuteta).
// Rajapinta on sama kuin SPEC.md:ssä, joten muut moduulit voivat kutsua tätä vapaasti.
(() => {
  const S = window.S = window.S || {};
  S.audio = {
    muted: false,
    unlock() {},
    sfx(name, opts) {},
    loop(name, on) {},
    toggleMute() { this.muted = !this.muted; return this.muted; },
  };
})();
