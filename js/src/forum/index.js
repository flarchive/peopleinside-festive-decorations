import app from 'flarum/forum/app';
import { initDecor } from './decor';
import { initHats } from './hats';
import { initEffects } from './effects';

app.initializers.add('peopleinside-festive-decorations', () => {
  const c = window.DFEST;
  if (!c || !c.enabled) return;

  if (c.christmas) {
    document.documentElement.classList.add('dfest-xmas');
  }

  if (c.theme) {
    initDecor(c);
  }

  if (c.hats) {
    initHats();
  }
  initEffects();
});
